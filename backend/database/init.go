package database

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

func Connect(dbfile string) (*sql.DB, error) {
	// Using connection string with parameters to handle concurrency better
	db, err := sql.Open("sqlite3", dbfile+"?_busy_timeout=5000&_journal_mode=WAL&_sync=NORMAL&cache=shared")
	if err != nil {
		return nil, err
	}

	// Set connection pool settings
	db.SetMaxOpenConns(25) // Limit max open connections
	db.SetMaxIdleConns(5)  // Keep some connections ready
	db.SetConnMaxLifetime(30 * time.Minute)
	db.SetConnMaxIdleTime(10 * time.Minute)

	err = db.Ping()
	if err != nil {
		return nil, err
	}

	log.Println("Connected to the database successfully")
	return db, nil
}

func InitializeDB(db *sql.DB, schemaFile string) error {
	schema, err := os.ReadFile(schemaFile)
	if err != nil {
		return fmt.Errorf("Failed to read schema file: %w", err)
	}
	_, err = db.Exec(string(schema))
	if err != nil {
		return fmt.Errorf("Failed to initialize database schema: %w", err)
	}

	log.Println("Database schema initialized successfully")
	return nil
}

func CleanupAllSessions(db *sql.DB) error {
	_, err := db.Exec(`DELETE FROM sessions`)
	if err != nil {
		return fmt.Errorf("Failed to delete all sessions: %w", err)
	}
	return nil
}
