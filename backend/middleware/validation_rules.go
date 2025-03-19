package middleware

import (
	"fmt"
	"net/mail"
	"reflect"
	"regexp"
)

func Required(value interface{}) (bool, string) {
	v := reflect.ValueOf(value)
	if v.Kind() == reflect.String {
		if v.String() == "" {
			return false, "Field is required"
		}
	} else if v.Kind() == reflect.Slice || v.Kind() == reflect.Array {
		// Check for empty arrays/slices
		if v.Len() == 0 {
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

func IsInteger(value interface{}) (bool, string) {
	switch v := value.(type) {
	case int:
		return true, ""
	case float64:
		if v == float64(int(v)) {
			return true, ""
		}
		return false, "Expected an integer value"
	default:
		return false, "Expected an integer value"
	}
}

func MinValue(min int) ValidationRule {
	return func(value interface{}) (bool, string) {
		switch v := value.(type) {
		case int:
			if v < min {
				return false, fmt.Sprintf("Value must be at least %d", min)
			}

		case float64:
			intValue := int(v)
			if float64(intValue) != v {
				return false, "Expected an integer value"
			}
			if intValue < min {
				return false, fmt.Sprintf("Value must be at least %d", min)
			}
		default:
			return false, "Expected an integer value"
		}
		return true, ""
	}
}

func MaxValue(max int) ValidationRule {
	return func(value interface{}) (bool, string) {
		switch v := value.(type) {
		case int:
			if v > max {
				return false, fmt.Sprintf("Value must not exceed %d", max)
			}

		case float64:
			intValue := int(v)
			if float64(intValue) != v {
				return false, "Expected an integer value"
			}
			if intValue > max {
				return false, fmt.Sprintf("Value must not exceed %d", max)
			}
		default:
			return false, "Expected an integer value"
		}
		return true, ""
	}
}

func IsArray(value interface{}) (bool, string) {
	v := reflect.ValueOf(value)
	if v.Kind() == reflect.Slice || v.Kind() == reflect.Array {
		return true, ""
	}

	if _, ok := value.([]interface{}); ok {
		return true, ""
	}

	return false, "Expected an array value"
}

func ArrayEach(elementRule ValidationRule) ValidationRule {
	return func(value interface{}) (bool, string) {
		isArray, msg := IsArray(value)
		if !isArray {
			return false, msg
		}

		v := reflect.ValueOf(value)
		if v.Kind() == reflect.Slice || v.Kind() == reflect.Array {
			for i := 0; i < v.Len(); i++ {
				if valid, msg := elementRule(v.Index(i).Interface()); !valid {
					return false, fmt.Sprintf("Element at index %d: %s", i, msg)
				}
			}
			return true, ""
		}

		if arr, ok := value.([]interface{}); ok {
			for i, item := range arr {
				valid, message := elementRule(item)
				if !valid {
					return false, fmt.Sprintf("Element at index %d: %s", i, message)
				}
			}
			return true, ""
		}

		return false, "Expected an array value"
	}
}

func ArrayMinLength(min int) ValidationRule {
	return func(value interface{}) (bool, string) {

		isArray, msg := IsArray(value)
		if !isArray {
			return false, msg
		}

		length := 0

		v := reflect.ValueOf(value)
		if v.Kind() == reflect.Slice || v.Kind() == reflect.Array {
			length = v.Len()
		} else if arr, ok := value.([]interface{}); ok {
			length = len(arr)
		}

		if length < min {
			return false, fmt.Sprintf("Array must contain at least %d elements", min)
		}

		return true, ""
	}
}

func ArrayMaxLength(max int) ValidationRule {
	return func(value interface{}) (bool, string) {

		isArray, msg := IsArray(value)
		if !isArray {
			return false, msg
		}

		length := 0

		v := reflect.ValueOf(value)
		if v.Kind() == reflect.Slice || v.Kind() == reflect.Array {
			length = v.Len()
		} else if arr, ok := value.([]interface{}); ok {
			length = len(arr)
		}

		if length > max {
			return false, fmt.Sprintf("Array must not contain more than %d elements", max)
		}

		return true, ""
	}
}

func ArrayUnique() ValidationRule {
	return func(value interface{}) (bool, string) {
		isArray, msg := IsArray(value)
		if !isArray {
			return false, msg
		}

		seen := make(map[interface{}]bool)

		v := reflect.ValueOf(value)
		if v.Kind() == reflect.Slice || v.Kind() == reflect.Array {
			for i := 0; i < v.Len(); i++ {
				item := v.Index(i).Interface()

				switch val := item.(type) {
				case float64:

					if val == float64(int(val)) {
						item = int(val)
					}
				}

				if _, exists := seen[item]; exists {
					return false, fmt.Sprintf("Duplicate value found: %v", item)
				}
				seen[item] = true
			}
			return true, ""
		}

		if arr, ok := value.([]interface{}); ok {
			for i, item := range arr {

				switch val := item.(type) {
				case float64:

					if val == float64(int(val)) {
						item = int(val)
					}
				}

				if _, exists := seen[item]; exists {
					return false, fmt.Sprintf("Duplicate value found at index %d", i)
				}
				seen[item] = true
			}
			return true, ""
		}

		return false, "Expected an array"
	}
}

func ArrayOfIntegers() ValidationRule {
	return ArrayEach(IsInteger)
}

func UniqueIntegers() ValidationRule {
	return func(value interface{}) (bool, string) {

		isArray, msg := IsArray(value)
		if !isArray {
			return false, msg
		}

		isIntegers, msg := ArrayOfIntegers()(value)
		if !isIntegers {
			return false, msg
		}

		return ArrayUnique()(value)
	}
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
