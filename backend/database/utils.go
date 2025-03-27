package database

import (
	"database/sql"
	"strings"
	"time"
)

// ExecuteWithRetry tries to execute a database function with retries for locked database errors
func ExecuteWithRetry[T any](db *sql.DB, maxRetries int, fn func() (T, error)) (T, error) {
	var result T
	var err error

	for i := 0; i < maxRetries; i++ {
		result, err = fn()
		if err == nil {
			return result, nil
		}

		// Check if this is a database locked error
		if strings.Contains(err.Error(), "database is locked") {
			// Wait a bit before retrying
			time.Sleep(time.Duration(i*100) * time.Millisecond)
			continue
		}

		// If it's not a database lock error, return immediately
		return result, err
	}

	return result, err
}

// ExecuteWithRetry for functions without return values
func ExecuteWithRetry0(db *sql.DB, maxRetries int, fn func() error) error {
	for i := 0; i < maxRetries; i++ {
		err := fn()
		if err == nil {
			return nil
		}

		// Check if this is a database locked error
		if strings.Contains(err.Error(), "database is locked") {
			// Wait a bit before retrying
			time.Sleep(time.Duration(i*100) * time.Millisecond)
			continue
		}

		// If it's not a database lock error, return immediately
		return err
	}

	return nil
}
