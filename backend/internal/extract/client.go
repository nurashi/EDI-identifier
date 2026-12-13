package extract

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/nurashi/EDI-identifier/backend/internal/compare"
)

var ErrUnavailable = errors.New("extraction service is not available")

var ErrTooSlow = errors.New("reading the PDF took too long")

const Timeout = 90 * time.Second

type Document struct {
	Pages        []string              `json:"pages"`
	Requirements []compare.Requirement `json:"requirements"`
}

type RejectedError struct {
	Reason string
}

func (e *RejectedError) Error() string { return e.Reason }

type Client struct {
	endpoint string
	http     *http.Client
}

func NewClient(baseURL string) *Client {
	return &Client{
		endpoint: strings.TrimRight(baseURL, "/") + "/extract",
		http:     &http.Client{Timeout: Timeout},
	}
}

func (c *Client) Extract(ctx context.Context, pdf []byte) (Document, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(pdf))
	if err != nil {
		return Document{}, err
	}
	req.Header.Set("Content-Type", "application/pdf")
	resp, err := c.http.Do(req)
	if err != nil {
		return Document{}, fmt.Errorf("%w: %w", ErrUnavailable, err)
	}
	defer resp.Body.Close()

	switch resp.StatusCode {
	case http.StatusOK:
		var doc Document
		if err := json.NewDecoder(resp.Body).Decode(&doc); err != nil {
			return Document{}, fmt.Errorf("%w: %w", ErrUnavailable, err)
		}
		return doc, nil
	case http.StatusUnprocessableEntity:
		var body struct {
			Error string `json:"error"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
			return Document{}, fmt.Errorf("%w: %w", ErrUnavailable, err)
		}
		return Document{}, &RejectedError{Reason: body.Error}
	case http.StatusGatewayTimeout:
		return Document{}, ErrTooSlow
	default:
		return Document{}, fmt.Errorf("%w: status %s", ErrUnavailable, resp.Status)
	}
}
