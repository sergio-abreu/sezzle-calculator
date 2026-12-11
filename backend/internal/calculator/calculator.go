// Package calculator performs calculator arithmetic. It has no HTTP types.
package calculator

import (
	"errors"
	"math"
)

var (
	// ErrDivisionByZero is returned when the divisor is zero.
	ErrDivisionByZero = errors.New("division by zero")
	// ErrNonFinite is returned when an operand or a result is NaN or Inf.
	ErrNonFinite = errors.New("non-finite result")
	// ErrNegativeSqrt is returned when the square root of a negative number is requested.
	ErrNegativeSqrt = errors.New("square root of negative number")
)

// Calculator evaluates arithmetic operations. The zero value is ready to use.
type Calculator struct{}

// New returns a Calculator.
func New() *Calculator {
	return &Calculator{}
}

func nonFinite(vals ...float64) bool {
	for _, v := range vals {
		if math.IsNaN(v) || math.IsInf(v, 0) {
			return true
		}
	}
	return false
}

func checkResult(result float64) (float64, error) {
	if nonFinite(result) {
		return 0, ErrNonFinite
	}
	return result, nil
}

// Add returns a + b.
func (c *Calculator) Add(a, b float64) (float64, error) {
	if nonFinite(a, b) {
		return 0, ErrNonFinite
	}
	return checkResult(a + b)
}

// Subtract returns a - b.
func (c *Calculator) Subtract(a, b float64) (float64, error) {
	if nonFinite(a, b) {
		return 0, ErrNonFinite
	}
	return checkResult(a - b)
}

// Multiply returns a * b.
func (c *Calculator) Multiply(a, b float64) (float64, error) {
	if nonFinite(a, b) {
		return 0, ErrNonFinite
	}
	return checkResult(a * b)
}

// Divide returns a / b. A zero divisor is rejected before the division.
func (c *Calculator) Divide(a, b float64) (float64, error) {
	if nonFinite(a, b) {
		return 0, ErrNonFinite
	}
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return checkResult(a / b)
}

// Power returns a raised to b using math.Pow. math.Pow defines 0 raised to 0 as 1.
func (c *Calculator) Power(a, b float64) (float64, error) {
	if nonFinite(a, b) {
		return 0, ErrNonFinite
	}
	return checkResult(math.Pow(a, b))
}

// Percent returns b percent of a, defined as a * (b / 100).
func (c *Calculator) Percent(a, b float64) (float64, error) {
	if nonFinite(a, b) {
		return 0, ErrNonFinite
	}
	return checkResult(a * (b / 100))
}

// Sqrt returns the square root of a.
func (c *Calculator) Sqrt(a float64) (float64, error) {
	if nonFinite(a) {
		return 0, ErrNonFinite
	}
	if a < 0 {
		return 0, ErrNegativeSqrt
	}
	return checkResult(math.Sqrt(a))
}
