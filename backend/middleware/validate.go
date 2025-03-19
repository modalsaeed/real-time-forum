package middleware

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/mail"
	"real-time-forum/backend/utils"
	"reflect"
	"regexp"
	"strings"
)

type ValidationRule func(value interface{}) (bool, string)

type NamedValidationRule struct {
	Name string
	Rule ValidationRule
}

type ValidationError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

func Required(value interface{}) (bool, string) {
	v := reflect.ValueOf(value)
	if v.Kind() == reflect.String {
		if v.String() == "" {
			return false, "Field is required"
		}
	} else if v.IsZero() {
		return false, "Field is required"
	}
	return true, ""
}

func IsRequired() NamedValidationRule {
	return NamedValidationRule{
		Name: "required",
		Rule: Required,
	}
}

func MinLength(min int) ValidationRule {
	return func(value interface{}) (bool, string) {
		str, ok := value.(string)
		if !ok {
			return false, "Expected a string value"
		}
		if len(str) < min {
			return false, fmt.Sprintf("Must be at least %d characters", min)
		}
		return true, ""
	}
}

func MaxLength(max int) ValidationRule {
	return func(value interface{}) (bool, string) {
		str, ok := value.(string)
		if !ok {
			return false, "Expected a string value"
		}
		if len(str) > max {
			return false, fmt.Sprintf("Must not exceed %d characters", max)
		}
		return true, ""
	}
}

func IsEmail(value interface{}) (bool, string) {
	str, ok := value.(string)
	if !ok {
		return false, "Expected a string value"
	}

	_, err := mail.ParseAddress(str)
	if err != nil {
		return false, "Invalid email address"
	}

	return true, ""
}

func MatchPattern(pattern string, message string) ValidationRule {
	regex := regexp.MustCompile(pattern)
	return func(value interface{}) (bool, string) {
		str, ok := value.(string)
		if !ok {
			return false, "Expected a string value"
		}
		if !regex.MatchString(str) {
			return false, message
		}
		return true, ""
	}
}

type Validator struct {
	rules map[string][]interface{}
}

func NewValidator() *Validator {
	return &Validator{
		rules: make(map[string][]interface{}),
	}
}

func (v *Validator) AddRule(field string, rule interface{}) *Validator {
	if _, ok := v.rules[field]; !ok {
		v.rules[field] = []interface{}{}
	}
	v.rules[field] = append(v.rules[field], rule)
	return v
}

func (v *Validator) Validate(data interface{}) []ValidationError {
	var errors []ValidationError

	val := reflect.ValueOf(data)
	if val.Kind() == reflect.Ptr {
		val = val.Elem()
	}

	if val.Kind() != reflect.Struct {
		return append(errors, ValidationError{Field: "", Message: "Expected a struct"})
	}

	typ := val.Type()

	// Iterate over all fields in the struct
	for i := 0; i < val.NumField(); i++ {
		field := typ.Field(i)

		// Get the JSON tag name
		jsonTag := field.Tag.Get("json")
		if jsonTag == "" || jsonTag == "-" {
			continue
		}
		jsonName := strings.SplitN(jsonTag, ",", 2)[0]

		// Check if there are rules for this field
		if rules, ok := v.rules[jsonName]; ok {
			fieldValue := val.Field(i).Interface()

			// Apply each rule
			for _, rule := range rules {
				var valid bool
				var message string

				if namedRule, ok := rule.(NamedValidationRule); ok {
					valid, message = namedRule.Rule(fieldValue)
				} else if validationRule, ok := rule.(ValidationRule); ok {
					valid, message = validationRule(fieldValue)
				} else {
					continue // Skip invalid rule types
				}

				if !valid {
					errors = append(errors, ValidationError{
						Field:   jsonName,
						Message: message,
					})
					break // Stop at first error for this field
				}
			}
		}
	}

	return errors
}

func ValidationMiddleware(validator *Validator) func(http.HandlerFunc) http.HandlerFunc {
	return func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			var requestData map[string]interface{}

			if r.Method == http.MethodPost || r.Method == http.MethodPut {
				if err := json.NewDecoder(r.Body).Decode(&requestData); err != nil {
					utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format: "+err.Error())
					return
				}

				var errors []ValidationError

				for fieldName, rules := range validator.rules {
					if value, ok := requestData[fieldName]; ok {
						for _, rule := range rules {
							var valid bool
							var message string

							// Handle different rule types
							if namedRule, ok := rule.(NamedValidationRule); ok {
								valid, message = namedRule.Rule(value)
							} else if validationRule, ok := rule.(ValidationRule); ok {
								valid, message = validationRule(value)
							} else {
								continue // Skip invalid rule types
							}

							if !valid {
								errors = append(errors, ValidationError{
									Field:   fieldName,
									Message: message,
								})
								break
							}
						}
					} else {
						for _, rule := range rules {
							if namedRule, ok := rule.(NamedValidationRule); ok && namedRule.Name == "required" {
								errors = append(errors, ValidationError{
									Field:   fieldName,
									Message: "Field is required",
								})
								break
							}
						}
					}
				}

				if len(errors) > 0 {
					utils.RespondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
						"error":  "Validation failed",
						"errors": errors,
					})
					log.Panicf("Validation failed: %v", errors)
					return
				}

				ctx := context.WithValue(r.Context(), "validatedData", requestData)
				r = r.WithContext(ctx)

				jsonData, err := json.Marshal(requestData)
				if err != nil {
					utils.RespondWithError(w, http.StatusInternalServerError, "Error processing request")
					return
				}

				// Replace the body with the new reader
				r.Body = io.NopCloser(bytes.NewBuffer(jsonData))

				// Update content length to match the new body
				r.ContentLength = int64(len(jsonData))
				r.Header.Set("Content-Length", fmt.Sprintf("%d", len(jsonData)))
			}

			next(w, r)

		}
	}
}
