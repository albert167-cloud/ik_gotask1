package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

// How often we ask Campay for the status, and how long we are willing to wait.
const (
	pollInterval = 5 * time.Second
	maxWait      = 3 * time.Minute
)

// The settings we read from the .env file (never hard code the API key).
var apiKey, baseURL string

func main() {
	// Load the .env file that sits in the same folder as this program.
	if err := godotenv.Load(); err != nil {
		fmt.Println("Could not read the .env file:", err)
		os.Exit(1)
	}

	// Read the API key and the Campay address, then tidy them up.
	apiKey = cleanKey(os.Getenv("API_KEY"))
	baseURL = strings.TrimRight(strings.TrimSpace(os.Getenv("BASE_URL")), "/")
	if apiKey == "" {
		fmt.Println("API_KEY is missing in your .env file")
		os.Exit(1)
	}
	if baseURL == "" {
		fmt.Println("BASE_URL is missing in your .env file")
		os.Exit(1)
	}

	// A reader that lets us take typed input from the terminal.
	reader := bufio.NewReader(os.Stdin)

	// 1. Prompt the user to enter their mobile money number.
	phone := ask(reader, "Enter your mobile money number (e.g. 237670000000): ")
	phone = strings.NewReplacer("+", "", " ", "").Replace(phone)
	if phone == "" {
		fmt.Println("The mobile money number cannot be empty.")
		os.Exit(1)
	}

	// 2. Prompt the user to enter an amount (it must be a whole number above 0).
	amountText := ask(reader, "Enter the amount: ")
	amount, err := strconv.Atoi(amountText)
	if err != nil || amount <= 0 {
		fmt.Println("The amount must be a whole number greater than 0.")
		os.Exit(1)
	}

	// 3. Prompt the user to enter a description.
	description := ask(reader, "Enter a description: ")
	if description == "" {
		fmt.Println("The description cannot be empty.")
		os.Exit(1)
	}

	// Build the request body. The external reference is unique for each payment.
	body, _ := json.Marshal(map[string]string{
		"amount":             strconv.Itoa(amount),
		"from":               phone,
		"description":        description,
		"external_reference": strconv.FormatInt(time.Now().UnixNano(), 10),
	})

	// Ask Campay to start collecting the money from the user's phone.
	data, status, err := callCampay("POST", "/collect/", body)
	if err != nil {
		fmt.Println("Could not reach Campay:", err)
		os.Exit(1)
	}
	if status >= 400 {
		fmt.Println("Campay rejected the request:", string(data))
		os.Exit(1)
	}

	// Campay replies with a reference that we use to track this payment.
	var started struct {
		Reference string `json:"reference"`
	}
	json.Unmarshal(data, &started)
	if started.Reference == "" {
		fmt.Println("No reference returned by Campay:", string(data))
		os.Exit(1)
	}

	// 4. Wait for the user to complete the transaction on their phone.
	fmt.Println("\nPayment request sent. Please approve it on your phone.")
	fmt.Println("Waiting for confirmation...")
	final := waitForResult(started.Reference)

	// 5. Print the final status of the transaction.
	fmt.Println("\nFinal status:", final)
}

// ask prints a question and returns what the user typed, without extra spaces.
func ask(r *bufio.Reader, question string) string {
	fmt.Print(question)
	text, _ := r.ReadString('\n')
	return strings.TrimSpace(text)
}

// waitForResult keeps checking the payment until it is no longer PENDING.
func waitForResult(reference string) string {
	deadline := time.Now().Add(maxWait)

	for time.Now().Before(deadline) {
		// Wait a few seconds between checks so we do not spam Campay.
		time.Sleep(pollInterval)

		data, status, err := callCampay("GET", "/transaction/"+reference+"/", nil)
		if err != nil || status >= 400 {
			fmt.Println("Could not check the status, trying again...")
			continue
		}

		// Read the status field from Campay's reply.
		var result struct {
			Status string `json:"status"`
		}
		json.Unmarshal(data, &result)
		fmt.Println("Current status:", result.Status)

		// Anything other than PENDING (or empty) means the payment has finished.
		if result.Status != "" && result.Status != "PENDING" {
			return result.Status
		}
	}

	// We stopped waiting because the time limit was reached.
	return "TIMED OUT (the payment was not confirmed in time)"
}

// cleanKey removes spaces, quotes and an accidental "Token " prefix.
func cleanKey(k string) string {
	k = strings.TrimSpace(k)
	k = strings.Trim(k, `"'`)
	k = strings.TrimPrefix(k, "Token ")
	return strings.TrimSpace(k)
}

// callCampay sends a request to Campay and returns the body and status code.
func callCampay(method, path string, body []byte) ([]byte, int, error) {
	// Only attach a JSON body when we have one to send.
	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequest(method, baseURL+path, reader)
	if err != nil {
		return nil, 0, err
	}

	// The API key goes in the Authorization header, never in the code.
	req.Header.Set("Authorization", "Token "+apiKey)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	// Do not wait forever if Campay is slow.
	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	data, _ := io.ReadAll(resp.Body)
	return data, resp.StatusCode, nil
}
