// Package httpapi adapts calculator.Calculator to HTTP. Arithmetic stays on the calculator.
package httpapi

import (
	"encoding/json"
	"errors"
	"math"
	"mime"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/sergio-abreu/sezzle-calculator/backend/internal/calculator"
)

type errorBody struct {
	Error string `json:"error"`
}

type resultBody struct {
	Result float64 `json:"result"`
}

type healthBody struct {
	Status string `json:"status"`
}

type numberStatus int

const (
	numberOK numberStatus = iota
	numberMissing
	numberInvalid
	numberNonFinite
)

// NewEngine returns a Gin engine with health, calculator routes, CORS, and JSON errors.
func NewEngine() *gin.Engine {
	calc := calculator.New()

	r := gin.New()
	r.HandleMethodNotAllowed = true
	r.Use(gin.Recovery(), corsMiddleware())
	r.NoRoute(func(c *gin.Context) {
		writeError(c, http.StatusNotFound, "not found")
	})
	r.NoMethod(func(c *gin.Context) {
		writeError(c, http.StatusMethodNotAllowed, "method not allowed")
	})

	r.GET("/health", health)

	api := r.Group("/api/v1")
	api.POST("/add", binaryHandler(calc.Add))
	api.POST("/subtract", binaryHandler(calc.Subtract))
	api.POST("/multiply", binaryHandler(calc.Multiply))
	api.POST("/divide", binaryHandler(calc.Divide))
	api.POST("/power", binaryHandler(calc.Power))
	api.POST("/percent", binaryHandler(calc.Percent))
	api.POST("/sqrt", sqrtHandler(calc))

	return r
}

func health(c *gin.Context) {
	c.JSON(http.StatusOK, healthBody{Status: "ok"})
}

func binaryHandler(op func(a, b float64) (float64, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		a, b, ok := decodeOperands(c, true)
		if !ok {
			return
		}
		result, err := op(a, b)
		writeResult(c, result, err)
	}
}

func sqrtHandler(calc *calculator.Calculator) gin.HandlerFunc {
	return func(c *gin.Context) {
		a, _, ok := decodeOperands(c, false)
		if !ok {
			return
		}
		result, err := calc.Sqrt(a)
		writeResult(c, result, err)
	}
}

func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func decodeOperands(c *gin.Context, requireB bool) (float64, float64, bool) {
	mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || !strings.EqualFold(mediaType, "application/json") {
		writeError(c, http.StatusBadRequest, "content type must be application/json")
		return 0, 0, false
	}

	var body struct {
		A json.RawMessage `json:"a"`
		B json.RawMessage `json:"b"`
	}
	if err := json.NewDecoder(c.Request.Body).Decode(&body); err != nil {
		writeError(c, http.StatusBadRequest, "malformed json")
		return 0, 0, false
	}

	a, status := parseNumber(body.A)
	if !acceptNumber(c, "a", status) {
		return 0, 0, false
	}
	if !requireB {
		return a, 0, true
	}

	b, status := parseNumber(body.B)
	if !acceptNumber(c, "b", status) {
		return 0, 0, false
	}
	return a, b, true
}

func acceptNumber(c *gin.Context, name string, status numberStatus) bool {
	switch status {
	case numberOK:
		return true
	case numberMissing:
		writeError(c, http.StatusBadRequest, "missing "+name)
	case numberInvalid:
		writeError(c, http.StatusBadRequest, name+" must be a number")
	case numberNonFinite:
		writeError(c, http.StatusBadRequest, calculator.ErrNonFinite.Error())
	default:
		writeError(c, http.StatusBadRequest, "malformed json")
	}
	return false
}

func parseNumber(raw json.RawMessage) (float64, numberStatus) {
	if len(raw) == 0 || string(raw) == "null" {
		return 0, numberMissing
	}
	f, err := strconv.ParseFloat(string(raw), 64)
	if err != nil {
		if errors.Is(err, strconv.ErrRange) {
			return 0, numberNonFinite
		}
		return 0, numberInvalid
	}
	if math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, numberNonFinite
	}
	return f, numberOK
}

func writeResult(c *gin.Context, result float64, err error) {
	if err != nil {
		writeError(c, http.StatusBadRequest, err.Error())
		return
	}
	c.JSON(http.StatusOK, resultBody{Result: result})
}

func writeError(c *gin.Context, status int, message string) {
	c.JSON(status, errorBody{Error: message})
}
