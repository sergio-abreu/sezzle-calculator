package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	os.Exit(m.Run())
}

func TestEndpoints(t *testing.T) {
	srv := httptest.NewServer(NewEngine())
	t.Cleanup(srv.Close)

	t.Run("health", func(t *testing.T) {
		resp, err := http.Get(srv.URL + "/health")
		require.NoError(t, err)
		defer resp.Body.Close()

		require.Equal(t, http.StatusOK, resp.StatusCode)
		var body healthBody
		require.NoError(t, json.NewDecoder(resp.Body).Decode(&body))
		assert.Equal(t, "ok", body.Status)
	})

	tests := []struct {
		name string
		path string
		body string
		want float64
	}{
		{name: "add", path: "/api/v1/add", body: `{"a":2,"b":3}`, want: 5},
		{name: "subtract", path: "/api/v1/subtract", body: `{"a":5,"b":3}`, want: 2},
		{name: "multiply", path: "/api/v1/multiply", body: `{"a":4,"b":2}`, want: 8},
		{name: "divide", path: "/api/v1/divide", body: `{"a":8,"b":2}`, want: 4},
		{name: "power", path: "/api/v1/power", body: `{"a":2,"b":3}`, want: 8},
		{name: "sqrt", path: "/api/v1/sqrt", body: `{"a":9}`, want: 3},
		{name: "percent", path: "/api/v1/percent", body: `{"a":200,"b":15}`, want: 30},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			resp, err := http.Post(srv.URL+tt.path, "application/json", strings.NewReader(tt.body))
			require.NoError(t, err)
			defer resp.Body.Close()

			require.Equal(t, http.StatusOK, resp.StatusCode)
			var body resultBody
			require.NoError(t, json.NewDecoder(resp.Body).Decode(&body))
			assert.Equal(t, tt.want, body.Result)
		})
	}
}
