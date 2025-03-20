package middleware

func UserRegistrationValidator() *Validator {
	return NewValidator().
		AddRule("username", IsRequired()).
		AddRule("username", MinLength(3)).
		AddRule("username", MaxLength(30)).
		AddRule("username", MatchPattern("^[a-zA-Z0-9_]+$", "Username must contain only letters, numbers, and underscores")).
		AddRule("email", IsRequired()).
		AddRule("email", IsEmail).
		AddRule("password", IsRequired()).
		AddRule("password", MinLength(8)).
		AddRule("birthdate", IsRequired()).
		AddRule("birthdate", MatchPattern("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "Invalid date format")). // YYYY-MM-DD
		AddRule("gender", IsRequired()).
		AddRule("first_name", IsRequired()).
		AddRule("first_name", MinLength(2)).
		AddRule("first_name", MaxLength(30)).
		AddRule("last_name", IsRequired()).
		AddRule("last_name", MinLength(2)).
		AddRule("last_name", MaxLength(30))
}

func LoginValidator() *Validator {
	return NewValidator().
		AddRule("identifier", IsRequired()).
		AddRule("password", IsRequired())
}

func PostValidator() *Validator {
	return NewValidator().
		AddRule("title", IsRequired()).
		AddRule("title", MinLength(5)).
		AddRule("title", MaxLength(200)).
		AddRule("content", IsRequired()).
		AddRule("content", MinLength(10)).
		AddRule("categories", IsRequired()).
		AddRule("categories", ArrayMinLength(1)).
		AddRule("categories", ArrayOfIntegers()).
		AddRule("categories", ArrayUnique())
}

func CommentValidator() *Validator {
	return NewValidator().
		AddRule("content", IsRequired()).
		AddRule("content", MinLength(1)).
		AddRule("content", MaxLength(2000))
}

func CategoryValidator() *Validator {
	return NewValidator().
		AddRule("name", IsRequired()).
		AddRule("name", MinLength(3)).
		AddRule("name", MaxLength(30)).
		AddRule("description", IsRequired()).
		AddRule("description", MinLength(10)).
		AddRule("description", MaxLength(200)).
		AddRule("image_path", IsRequired())
}

func MessageValidator() *Validator {
	return NewValidator().
		AddRule("content", IsRequired()).
		AddRule("content", MinLength(1)).
		AddRule("content", MaxLength(2000)).
		AddRule("receiver_id", IsRequired()).
		AddRule("sender_id", IsRequired()).
		AddRule("type", IsRequired())
}

func UpdateUserValidator() *Validator {
	return NewValidator().
		AddRule("username", IsRequired()).
		AddRule("username", MinLength(3)).
		AddRule("username", MaxLength(30)).
		AddRule("username", MatchPattern("^[a-zA-Z0-9_]+$", "Username must contain only letters, numbers, and underscores")).
		AddRule("email", IsRequired()).
		AddRule("email", IsEmail).
		AddRule("birthdate", IsRequired()).
		AddRule("birthdate", MatchPattern("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "Invalid date format")). // YYYY-MM-DD
		AddRule("gender", IsRequired()).
		AddRule("first_name", IsRequired()).
		AddRule("first_name", MinLength(2)).
		AddRule("first_name", MaxLength(30)).
		AddRule("last_name", IsRequired()).
		AddRule("last_name", MinLength(2)).
		AddRule("last_name", MaxLength(30))
}
