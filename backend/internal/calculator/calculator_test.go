package calculator

import (
	"math"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func assertOp(t *testing.T, got float64, err error, want float64, wantErr string) {
	t.Helper()
	if wantErr != "" {
		require.EqualError(t, err, wantErr)
		return
	}
	require.NoError(t, err)
	assert.Equal(t, want, got)
}

func TestAdd(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a, b    float64
		want    float64
		wantErr string
	}{
		{name: "positives", a: 2, b: 3, want: 5},
		{name: "negatives", a: -2, b: -3, want: -5},
		{name: "zero", a: 0, b: 5, want: 5},
		{name: "non-finite a", a: math.NaN(), b: 1, wantErr: ErrNonFinite.Error()},
		{name: "non-finite b", a: 1, b: math.Inf(1), wantErr: ErrNonFinite.Error()},
		{name: "overflow result", a: math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Add(tt.a, tt.b)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}

func TestSubtract(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a, b    float64
		want    float64
		wantErr string
	}{
		{name: "positives", a: 5, b: 3, want: 2},
		{name: "negatives", a: -2, b: -3, want: 1},
		{name: "zero", a: 0, b: 0, want: 0},
		{name: "non-finite a", a: math.Inf(-1), b: 1, wantErr: ErrNonFinite.Error()},
		{name: "overflow result", a: math.MaxFloat64, b: -math.MaxFloat64, wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Subtract(tt.a, tt.b)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}

func TestMultiply(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a, b    float64
		want    float64
		wantErr string
	}{
		{name: "positives", a: 4, b: 2, want: 8},
		{name: "negatives", a: -4, b: -2, want: 8},
		{name: "zero", a: 0, b: 9, want: 0},
		{name: "negative and positive", a: -4, b: 2, want: -8},
		{name: "non-finite b", a: 2, b: math.NaN(), wantErr: ErrNonFinite.Error()},
		{name: "overflow result", a: math.MaxFloat64, b: 2, wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Multiply(tt.a, tt.b)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}

func TestDivide(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a, b    float64
		want    float64
		wantErr string
	}{
		{name: "positives", a: 8, b: 2, want: 4},
		{name: "negative dividend", a: -8, b: 2, want: -4},
		{name: "negative divisor", a: 8, b: -2, want: -4},
		{name: "zero dividend", a: 0, b: 5, want: 0},
		{name: "division by zero", a: 1, b: 0, wantErr: ErrDivisionByZero.Error()},
		{name: "negative zero divisor", a: 1, b: math.Copysign(0, -1), wantErr: ErrDivisionByZero.Error()},
		{name: "non-finite dividend", a: math.Inf(1), b: 2, wantErr: ErrNonFinite.Error()},
		{name: "non-finite over zero", a: math.NaN(), b: 0, wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Divide(tt.a, tt.b)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}

func TestPower(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a, b    float64
		want    float64
		wantErr string
	}{
		{name: "positives", a: 2, b: 3, want: 8},
		{name: "zero to zero", a: 0, b: 0, want: 1},
		{name: "negative base integer power", a: -2, b: 3, want: -8},
		{name: "negative base even integer power", a: -2, b: 2, want: 4},
		{name: "zero exponent", a: -5, b: 0, want: 1},
		{name: "non-integer negative base", a: -2, b: 0.5, wantErr: ErrNonFinite.Error()},
		{name: "zero to negative power", a: 0, b: -1, wantErr: ErrNonFinite.Error()},
		{name: "non-finite exponent", a: 2, b: math.Inf(1), wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Power(tt.a, tt.b)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}

func TestPercent(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a, b    float64
		want    float64
		wantErr string
	}{
		{name: "fifteen percent of 200", a: 200, b: 15, want: 30},
		{name: "negative base", a: -200, b: 15, want: -30},
		{name: "zero percent", a: 200, b: 0, want: 0},
		{name: "percent of zero", a: 0, b: 15, want: 0},
		{name: "negative percent", a: 200, b: -15, want: -30},
		{name: "non-finite percent", a: 10, b: math.NaN(), wantErr: ErrNonFinite.Error()},
		{name: "overflow result", a: math.MaxFloat64, b: 1000, wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Percent(tt.a, tt.b)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}

func TestSqrt(t *testing.T) {
	c := New()
	tests := []struct {
		name    string
		a       float64
		want    float64
		wantErr string
	}{
		{name: "perfect square", a: 9, want: 3},
		{name: "zero", a: 0, want: 0},
		{name: "negative", a: -1, wantErr: ErrNegativeSqrt.Error()},
		{name: "non-finite", a: math.NaN(), wantErr: ErrNonFinite.Error()},
		{name: "positive infinity", a: math.Inf(1), wantErr: ErrNonFinite.Error()},
		{name: "negative infinity", a: math.Inf(-1), wantErr: ErrNonFinite.Error()},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := c.Sqrt(tt.a)
			assertOp(t, got, err, tt.want, tt.wantErr)
		})
	}
}
