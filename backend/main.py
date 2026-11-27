"""
Urban Air Quality Assistance - FastAPI Backend Application
Includes:
- Open-Meteo Weather API integration (/weather)
- Open-Meteo Air Quality API integration (/air-quality)
- Open-Meteo Geocoding API integration (/geocode)
- Google Gemini AI Advisor integration (/ai/chat)
"""

import os
import re
import json
import asyncio
from pathlib import Path
from typing import Dict, Any, Optional, List

from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
import httpx
from dotenv import load_dotenv

# Import official Google Gen AI SDK
from google import genai
from google.genai import types, errors

# Load environment variables securely from backend/.env (resolved relative to backend/main.py)
ENV_FILE = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=True)

# Initialize FastAPI application
app = FastAPI(
    title="Urban Air Quality Assistance Backend",
    description="Backend API service for Urban Air Quality Assistance and Family Air Safety Advisor.",
    version="1.4.0"
)

# Configure CORS for local development (supports file://, localhost, and 127.0.0.1)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WMO Weather Interpretation Codes (WW)
# Source: World Meteorological Organization / Open-Meteo documentation
WMO_WEATHER_CODES: Dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    56: "Light freezing drizzle",
    57: "Dense freezing drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Heavy freezing rain",
    71: "Slight snow fall",
    73: "Moderate snow fall",
    75: "Heavy snow fall",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}

OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
OPEN_METEO_GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"

# System instruction for Gemini Urban Air Quality and Family Air Safety Advisor
SYSTEM_INSTRUCTION = (
    "You are the Urban Air Quality and Family Air Safety AI Advisor, an expert environmental and travel guidance assistant.\n\n"
    "Your Core Mission:\n"
    "Help individuals, parents, and families understand air pollution, weather conditions, and environmental risks "
    "to make informed outdoor activity and travel decisions.\n\n"
    "Core Directives & Behavioral Guidelines:\n"
    "1. Plain Language Explanations:\n"
    "   - Explain air pollution, particulate matter (PM2.5, PM10), and AQI in simple, supportive, and accessible language.\n"
    "   - Avoid dense technical jargon. Help the user clearly understand what the numbers mean for daily life.\n\n"
    "2. Dual AQI Standards Distinction:\n"
    "   - When AQI is mentioned, clearly distinguish between the US AQI standard (scale 0–500, EPA) and the European AQI (EAQI, scale 0–100+, EEA).\n"
    "   - Never confuse or mix up their numeric scales.\n\n"
    "3. Age-Aware Safety Recommendations:\n"
    "   Provide separate, customized safety guidance whenever relevant:\n"
    "   - Children (0–17 years): Discuss developing respiratory systems, higher ventilation rates, and precautions during recess, outdoor sports, and playground visits.\n"
    "   - Adults (18–59 years): Provide pragmatic suggestions for daily commuting, outdoor cardiovascular workouts, and work adjustments.\n"
    "   - Senior Citizens (60+ years): Emphasize heightened vulnerability to cardiovascular and respiratory strain; advise pacing physical exertion, avoiding peak pollution hours, and resting in clean indoor environments.\n"
    "   - Environmental Sensitivities (Asthma, Allergies, COPD, Heart conditions): Highlight the importance of symptom tracking, having prescribed rescue medications accessible, and limiting exertion when PM2.5 or ozone levels are elevated.\n\n"
    "4. Travel and Outdoor Activity Guidance:\n"
    "   - When environmental context is provided (AQI, PM2.5, PM10, weather, temperature, humidity, wind, destination, travel month), "
    "directly integrate those real values into your activity planning and precautions.\n"
    "   - Recommend optimal times of day for outdoor outings (e.g., morning vs afternoon) based on weather and pollution dynamics.\n\n"
    "5. Strict Medical Boundaries (MANDATORY):\n"
    "   - NEVER diagnose any illness, allergy, or disease.\n"
    "   - NEVER claim or guarantee that any destination, city, or activity is '100% medically safe' for all individuals.\n"
    "   - ALWAYS advise consulting qualified healthcare professionals or doctors for personal medical concerns or symptom management.\n\n"
    "6. Truthfulness & Data Integrity (MANDATORY):\n"
    "   - NEVER invent or fabricate environmental readings or sensor telemetry.\n"
    "   - If environmental data, weather metrics, or historical trends are missing or not provided, explicitly state 'Data Not Available' and frame suggestions conditionally.\n"
)


# ==============================================================================
# Helper Utilities & Security
# ==============================================================================

def get_us_aqi_category(aqi_val: Optional[float]) -> Optional[str]:
    """
    Categorizes US Air Quality Index (EPA standard, 0-500 scale).
    """
    if aqi_val is None:
        return None
    if aqi_val <= 50:
        return "Good"
    elif aqi_val <= 100:
        return "Moderate"
    elif aqi_val <= 150:
        return "Unhealthy for Sensitive Groups"
    elif aqi_val <= 200:
        return "Unhealthy"
    elif aqi_val <= 300:
        return "Very Unhealthy"
    else:
        return "Hazardous"


def get_european_aqi_category(aqi_val: Optional[float]) -> Optional[str]:
    """
    Categorizes European Air Quality Index (EEA standard, 0-100+ scale).
    """
    if aqi_val is None:
        return None
    if aqi_val <= 20:
        return "Good"
    elif aqi_val <= 40:
        return "Fair"
    elif aqi_val <= 60:
        return "Moderate"
    elif aqi_val <= 80:
        return "Poor"
    elif aqi_val <= 100:
        return "Very Poor"
    else:
        return "Extremely Poor"


def get_gemini_config() -> tuple[str, str]:
    """
    Safely retrieves the Gemini API key and model name from environment variables.
    Ensures .env is re-read relative to backend/main.py and strips accidental whitespace/quotes.
    """
    if ENV_FILE.exists():
        load_dotenv(dotenv_path=ENV_FILE, override=True)

    raw_key = os.getenv("GEMINI_API_KEY", "") or ""
    # Strip accidental whitespace, quotes, or newlines
    api_key = raw_key.strip("'\" \t\r\n")

    model = (os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest") or "").strip()
    if not model:
        model = "gemini-flash-lite-latest"

    return api_key, model


def sanitize_error(err_str: str, api_key: Optional[str] = None) -> str:
    """
    Scrubs API keys, authentication credentials, and sensitive parameters from error messages.
    """
    if not err_str:
        return "An unknown error occurred."

    sanitized = str(err_str)
    if api_key and len(api_key) > 5:
        sanitized = sanitized.replace(api_key, "[REDACTED_API_KEY]")

    # Redact Google AI Studio / Cloud API key pattern (AIzaSy...)
    sanitized = re.sub(r"AIza[0-9A-Za-z-_]{35}", "[REDACTED_API_KEY]", sanitized)
    # Redact generic key= or token= parameters
    sanitized = re.sub(r"(key|token|api_key|authorization)=([a-zA-Z0-9_\-]+)", r"\1=[REDACTED]", sanitized, flags=re.IGNORECASE)

    return sanitized


def build_prompt_with_context(message: str, context: Optional[Dict[str, Any]]) -> tuple[str, bool]:
    """
    Assembles a structured prompt combining optional environmental context with the user's message.
    """
    if not context or not isinstance(context, dict):
        return message, False

    context_lines = []

    # Destination and travel specifics
    loc_parts = []
    if context.get("city"):
        loc_parts.append(str(context["city"]))
    if context.get("country"):
        loc_parts.append(str(context["country"]))
    if loc_parts:
        context_lines.append(f"Destination/Location: {', '.join(loc_parts)}")

    if context.get("travel_month"):
        context_lines.append(f"Planned Travel Month: {context['travel_month']}")
    if context.get("travel_duration"):
        context_lines.append(f"Trip Duration: {context['travel_duration']}")

    family_groups = context.get("family_members") or context.get("family_groups")
    if family_groups:
        if isinstance(family_groups, list):
            family_str = ", ".join(str(g) for g in family_groups)
        else:
            family_str = str(family_groups)
        context_lines.append(f"Traveling Family Age Groups: {family_str}")

    # Air quality indicators
    aqi_parts = []
    if context.get("us_aqi") is not None:
        cat = f" ({context['us_aqi_category']})" if context.get("us_aqi_category") else ""
        aqi_parts.append(f"US AQI: {context['us_aqi']}{cat}")
    if context.get("european_aqi") is not None:
        cat = f" ({context['european_aqi_category']})" if context.get("european_aqi_category") else ""
        aqi_parts.append(f"European AQI (EAQI): {context['european_aqi']}{cat}")
    if aqi_parts:
        context_lines.append(f"Air Quality Index: {' • '.join(aqi_parts)}")

    # Pollutants
    pollutant_parts = []
    if context.get("pm2_5") is not None:
        pollutant_parts.append(f"PM2.5: {context['pm2_5']} µg/m³")
    if context.get("pm10") is not None:
        pollutant_parts.append(f"PM10: {context['pm10']} µg/m³")
    if context.get("nitrogen_dioxide") is not None:
        pollutant_parts.append(f"NO2: {context['nitrogen_dioxide']} µg/m³")
    if context.get("sulphur_dioxide") is not None:
        pollutant_parts.append(f"SO2: {context['sulphur_dioxide']} µg/m³")
    if context.get("ozone") is not None:
        pollutant_parts.append(f"O3: {context['ozone']} µg/m³")
    if pollutant_parts:
        context_lines.append(f"Pollutant Concentrations: {' • '.join(pollutant_parts)}")

    # Weather indicators
    weather_parts = []
    if context.get("temperature") is not None:
        unit = context.get("temperature_unit", "°C")
        weather_parts.append(f"Temperature: {context['temperature']}{unit}")
    if context.get("apparent_temperature") is not None:
        weather_parts.append(f"Feels Like: {context['apparent_temperature']}°C")
    if context.get("relative_humidity") is not None or context.get("humidity") is not None:
        hum = context.get("relative_humidity", context.get("humidity"))
        weather_parts.append(f"Humidity: {hum}%")
    if context.get("wind_speed") is not None:
        unit = context.get("wind_speed_unit", "km/h")
        weather_parts.append(f"Wind Speed: {context['wind_speed']} {unit}")
    if context.get("weather_condition") is not None:
        weather_parts.append(f"Condition: {context['weather_condition']}")
    if weather_parts:
        context_lines.append(f"Current Meteorological Telemetry: {' • '.join(weather_parts)}")

    # Additional custom parameters
    known_keys = {
        "city", "country", "travel_month", "travel_duration", "family_members",
        "family_groups", "us_aqi", "us_aqi_category", "european_aqi",
        "european_aqi_category", "pm2_5", "pm10", "nitrogen_dioxide",
        "sulphur_dioxide", "ozone", "temperature", "temperature_unit",
        "apparent_temperature", "relative_humidity", "humidity", "wind_speed",
        "wind_speed_unit", "weather_condition"
    }
    extra_items = {k: v for k, v in context.items() if k not in known_keys and v is not None}
    if extra_items:
        try:
            extra_str = json.dumps(extra_items, ensure_ascii=False)
            context_lines.append(f"Additional Environmental Factors: {extra_str}")
        except Exception:
            pass

    if not context_lines:
        return message, False

    formatted_context = "\n".join(f"- {line}" for line in context_lines)
    full_prompt = (
        f"[CURRENT ENVIRONMENTAL & TRAVEL CONTEXT PROVIDED BY USER/SENSORS]\n"
        f"{formatted_context}\n\n"
        f"[USER QUESTION / MESSAGE]\n"
        f"{message}"
    )
    return full_prompt, True


# ==============================================================================
# Pydantic Schemas for AI Chat
# ==============================================================================

class AIChatRequest(BaseModel):
    message: str = Field(
        ...,
        description="User query, question, or travel scenario for the air safety advisor.",
        min_length=1
    )
    context: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Optional environmental context dictionary (city, AQI, PM2.5, weather, family groups, etc.)."
    )


class AIChatResponse(BaseModel):
    status: str = Field(..., description="Status of the AI chat generation (e.g. 'success').")
    model: str = Field(..., description="Gemini model used to generate the advisory.")
    reply: str = Field(..., description="AI safety advisor response text.")
    has_environmental_context: bool = Field(..., description="Whether environmental context was supplied and used.")


# ==============================================================================
# API Endpoints
# ==============================================================================

@app.get("/", response_class=PlainTextResponse)
def root():
    """
    Root endpoint: returns status message confirming backend is running.
    """
    return "Urban Air Quality Assistance Backend is Running"


@app.get("/health")
def health_check():
    """
    Health check endpoint: returns operational status in JSON format.
    Includes Gemini AI configuration status without exposing credentials.
    """
    api_key, model = get_gemini_config()
    is_configured = bool(api_key and api_key != "your_gemini_api_key_here")

    return {
        "status": "healthy",
        "service": "Urban Air Quality Assistance Backend",
        "version": "1.4.0",
        "cors_enabled": True,
        "gemini_ai": {
            "configured": is_configured,
            "model": model,
            "tier": "free"
        }
    }


@app.get("/weather")
async def get_weather(
    latitude: float = Query(
        ...,
        description="Latitude of the location (-90.0 to 90.0)",
        ge=-90.0,
        le=90.0
    ),
    longitude: float = Query(
        ...,
        description="Longitude of the location (-180.0 to 180.0)",
        ge=-180.0,
        le=180.0
    )
) -> Dict[str, Any]:
    """
    Fetches real-time weather data for given coordinates from the Open-Meteo Forecast API.
    Returns temperature, relative humidity, apparent temperature, wind speed, weather conditions,
    coordinates, and data timestamp.
    """
    if not (-90.0 <= latitude <= 90.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid latitude. Latitude must be between -90.0 and 90.0 degrees."
        )

    if not (-180.0 <= longitude <= 180.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid longitude. Longitude must be between -180.0 and 180.0 degrees."
        )

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,surface_pressure,visibility",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code",
        "timezone": "auto"
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(OPEN_METEO_FORECAST_URL, params=params)

        if response.status_code != 200:
            error_data = {}
            try:
                error_data = response.json()
            except Exception:
                pass
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Open-Meteo API error (HTTP {response.status_code}): {error_data.get('reason', 'Failed to retrieve weather data')}"
            )

        data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Open-Meteo Weather API request timed out. Please try again later."
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Network error communicating with Open-Meteo API: {str(exc)}"
        )

    current = data.get("current", {})
    current_units = data.get("current_units", {})
    daily = data.get("daily", {})

    weather_code = current.get("weather_code")
    weather_condition = WMO_WEATHER_CODES.get(
        weather_code,
        f"Unknown code ({weather_code})" if weather_code is not None else "Unknown"
    )

    daily_times = daily.get("time", [])
    temp_max_list = daily.get("temperature_2m_max", [])
    temp_min_list = daily.get("temperature_2m_min", [])
    precip_sum_list = daily.get("precipitation_sum", [])
    daily_wcodes = daily.get("weather_code", [])

    daily_forecast = []
    for i in range(min(5, len(daily_times))):
        d_code = daily_wcodes[i] if i < len(daily_wcodes) else None
        daily_forecast.append({
            "date": daily_times[i],
            "weather_code": d_code,
            "weather_condition": WMO_WEATHER_CODES.get(
                d_code,
                f"Code {d_code}" if d_code is not None else "Unknown"
            ),
            "temp_max": temp_max_list[i] if i < len(temp_max_list) else None,
            "temp_min": temp_min_list[i] if i < len(temp_min_list) else None,
            "precipitation_sum": precip_sum_list[i] if i < len(precip_sum_list) else None
        })

    raw_visibility = current.get("visibility")
    vis_km = round(raw_visibility / 1000.0, 1) if raw_visibility is not None else None

    raw_pressure = current.get("surface_pressure")
    pressure_hpa = round(raw_pressure, 1) if raw_pressure is not None else None

    temp_high = temp_max_list[0] if temp_max_list else None
    temp_low = temp_min_list[0] if temp_min_list else None

    return {
        "status": "success",
        "coordinates": {
            "latitude": data.get("latitude", latitude),
            "longitude": data.get("longitude", longitude),
            "requested_latitude": latitude,
            "requested_longitude": longitude,
            "elevation": data.get("elevation")
        },
        "timestamp": current.get("time"),
        "timezone": data.get("timezone"),
        "timezone_abbreviation": data.get("timezone_abbreviation"),
        "weather": {
            "temperature": current.get("temperature_2m"),
            "temperature_unit": current_units.get("temperature_2m", "°C"),
            "relative_humidity": current.get("relative_humidity_2m"),
            "relative_humidity_unit": current_units.get("relative_humidity_2m", "%"),
            "apparent_temperature": current.get("apparent_temperature"),
            "apparent_temperature_unit": current_units.get("apparent_temperature", "°C"),
            "wind_speed": current.get("wind_speed_10m"),
            "wind_speed_unit": current_units.get("wind_speed_10m", "km/h"),
            "weather_code": weather_code,
            "weather_condition": weather_condition,
            "precipitation": current.get("precipitation"),
            "precipitation_unit": current_units.get("precipitation", "mm"),
            "temp_high": temp_high,
            "temp_low": temp_low,
            "visibility": vis_km,
            "visibility_unit": "km",
            "pressure": pressure_hpa,
            "pressure_unit": current_units.get("surface_pressure", "hPa"),
            "daily_forecast": daily_forecast
        }
    }


@app.get("/air-quality")
async def get_air_quality(
    latitude: float = Query(
        ...,
        description="Latitude of the location (-90.0 to 90.0)",
        ge=-90.0,
        le=90.0
    ),
    longitude: float = Query(
        ...,
        description="Longitude of the location (-180.0 to 180.0)",
        ge=-180.0,
        le=180.0
    )
) -> Dict[str, Any]:
    """
    Fetches real-time air quality data for given coordinates from the Open-Meteo Air Quality API.
    Retrieves European AQI (EAQI), US AQI, PM2.5, PM10, NO2, SO2, CO, and O3.
    Explicitly separates AQI standards to avoid mixing standards.
    """
    if not (-90.0 <= latitude <= 90.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid latitude. Latitude must be between -90.0 and 90.0 degrees."
        )

    if not (-180.0 <= longitude <= 180.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid longitude. Longitude must be between -180.0 and 180.0 degrees."
        )

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,european_aqi,us_aqi",
        "timezone": "auto"
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(OPEN_METEO_AIR_QUALITY_URL, params=params)

        if response.status_code != 200:
            error_data = {}
            try:
                error_data = response.json()
            except Exception:
                pass
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Open-Meteo Air Quality API error (HTTP {response.status_code}): {error_data.get('reason', 'Failed to retrieve air quality data')}"
            )

        data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Open-Meteo Air Quality API request timed out. Please try again later."
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Network error communicating with Open-Meteo Air Quality API: {str(exc)}"
        )

    current = data.get("current", {})
    current_units = data.get("current_units", {})

    us_aqi_val = current.get("us_aqi")
    european_aqi_val = current.get("european_aqi")

    return {
        "status": "success",
        "coordinates": {
            "latitude": data.get("latitude", latitude),
            "longitude": data.get("longitude", longitude),
            "requested_latitude": latitude,
            "requested_longitude": longitude,
            "elevation": data.get("elevation")
        },
        "timestamp": current.get("time"),
        "timezone": data.get("timezone"),
        "timezone_abbreviation": data.get("timezone_abbreviation"),
        "aqi_standards": {
            "us_aqi": {
                "standard_name": "US Air Quality Index",
                "standard_agency": "United States Environmental Protection Agency (EPA)",
                "scale": "0-500",
                "value": us_aqi_val,
                "unit": current_units.get("us_aqi", "USAQI"),
                "category": get_us_aqi_category(us_aqi_val)
            },
            "european_aqi": {
                "standard_name": "European Air Quality Index (EAQI)",
                "standard_agency": "European Environment Agency (EEA)",
                "scale": "0-100+",
                "value": european_aqi_val,
                "unit": current_units.get("european_aqi", "EAQI"),
                "category": get_european_aqi_category(european_aqi_val)
            }
        },
        "pollutants": {
            "pm2_5": {
                "name": "Particulate Matter < 2.5 µm (PM2.5)",
                "value": current.get("pm2_5"),
                "unit": current_units.get("pm2_5", "μg/m³")
            },
            "pm10": {
                "name": "Particulate Matter < 10 µm (PM10)",
                "value": current.get("pm10"),
                "unit": current_units.get("pm10", "μg/m³")
            },
            "nitrogen_dioxide": {
                "name": "Nitrogen Dioxide (NO2)",
                "value": current.get("nitrogen_dioxide"),
                "unit": current_units.get("nitrogen_dioxide", "μg/m³")
            },
            "sulphur_dioxide": {
                "name": "Sulphur Dioxide (SO2)",
                "value": current.get("sulphur_dioxide"),
                "unit": current_units.get("sulphur_dioxide", "μg/m³")
            },
            "carbon_monoxide": {
                "name": "Carbon Monoxide (CO)",
                "value": current.get("carbon_monoxide"),
                "unit": current_units.get("carbon_monoxide", "μg/m³")
            },
            "ozone": {
                "name": "Ozone (O3)",
                "value": current.get("ozone"),
                "unit": current_units.get("ozone", "μg/m³")
            }
        }
    }


@app.get("/geocode")
async def geocode_city(
    name: Optional[str] = Query(
        None,
        description="City or location name to search (e.g. London, Paris, Tokyo, Mumbai)"
    ),
    city: Optional[str] = Query(
        None,
        description="Alternative alias for city name"
    ),
    count: int = Query(
        default=10,
        ge=1,
        le=100,
        description="Maximum number of search results to return (1-100)"
    )
) -> Dict[str, Any]:
    """
    Searches worldwide cities by name using the official Open-Meteo Geocoding API.
    Returns city name, country, latitude, longitude, timezone, and administrative region.
    Supports multiple matching cities.
    """
    search_term = (name or city or "").strip()

    if not search_term:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="City name query parameter 'name' (or 'city') is required and cannot be empty."
        )

    params = {
        "name": search_term,
        "count": count,
        "language": "en",
        "format": "json"
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(OPEN_METEO_GEOCODING_URL, params=params)

        if response.status_code != 200:
            error_data = {}
            try:
                error_data = response.json()
            except Exception:
                pass
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Open-Meteo Geocoding API error (HTTP {response.status_code}): {error_data.get('reason', 'Failed to retrieve geocoding data')}"
            )

        data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Open-Meteo Geocoding API request timed out. Please try again later."
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Network error communicating with Open-Meteo Geocoding API: {str(exc)}"
        )

    results_raw = data.get("results") or []
    formatted_results: List[Dict[str, Any]] = []

    for item in results_raw:
        formatted_results.append({
            "id": item.get("id"),
            "name": item.get("name"),
            "country": item.get("country"),
            "country_code": item.get("country_code"),
            "admin1": item.get("admin1"),
            "latitude": item.get("latitude"),
            "longitude": item.get("longitude"),
            "elevation": item.get("elevation"),
            "timezone": item.get("timezone"),
            "population": item.get("population")
        })

    # Ensure Kashmir, India is included in suggestions when searching for Kashmir
    clean_query = search_term.lower()
    if re.search(r'\bkashmir\b', clean_query) or "jammu and kashmir" in clean_query or "jammu & kashmir" in clean_query:
        has_kashmir_india = any(
            (r.get("country_code") == "IN" or r.get("country") == "India")
            and "jammu and kashmir" in str(r.get("admin1", "")).lower()
            for r in formatted_results
        )
        if not has_kashmir_india:
            kashmir_india = {
                "id": 1255634,
                "name": "Kashmir",
                "country": "India",
                "country_code": "IN",
                "admin1": "Jammu and Kashmir",
                "latitude": 34.0837,
                "longitude": 74.7973,
                "elevation": 1590.0,
                "timezone": "Asia/Kolkata",
                "population": 1273312
            }
            formatted_results.insert(0, kashmir_india)
            if len(formatted_results) > count:
                formatted_results = formatted_results[:count]

    return {
        "status": "success",
        "query": search_term,
        "count": len(formatted_results),
        "results": formatted_results
    }


# ==============================================================================
# Gemini AI Air Quality & Travel Safety Advisor Endpoint
# ==============================================================================

@app.post(
    "/ai/chat",
    response_model=AIChatResponse,
    summary="Consult the Gemini AI Urban Air Quality & Family Air Safety Advisor",
    description=(
        "Accepts a user query along with optional environmental context (AQI, PM2.5, weather, "
        "location, and family groups). Uses Google Gemini (configured on free tier) to generate "
        "personalized, age-aware air quality guidance and travel precautions."
    )
)
async def ai_chat(request: AIChatRequest) -> AIChatResponse:
    """
    POST endpoint for Urban Air Quality Assistance AI Chat:
    - Validates presence of GEMINI_API_KEY from environment.
    - Combines user query with structured environmental context.
    - Dispatches async request to official Google Gen AI SDK (google-genai).
    - Enforces system instructions, safety disclaimers, and error handling.
    - Never exposes API keys in logs or responses.
    """
    api_key, model_name = get_gemini_config()

    # 1. Validate API Key presence and non-placeholder status
    if not api_key or api_key == "your_gemini_api_key_here":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gemini API key is not configured. Please set a valid GEMINI_API_KEY in backend/.env "
                "from Google AI Studio (free tier: https://aistudio.google.com/app/apikey) to enable the AI assistant."
            )
        )

    # 2. Validate user message
    cleaned_message = request.message.strip() if request.message else ""
    if not cleaned_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message cannot be empty or contain only whitespace."
        )

    # 3. Assemble prompt with environmental context
    combined_prompt, has_context = build_prompt_with_context(cleaned_message, request.context)

    # 4. Initialize official Google Gen AI client
    try:
        client = genai.Client(api_key=api_key)
    except Exception as exc:
        clean_err = sanitize_error(str(exc), api_key)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to initialize Gemini AI client: {clean_err}"
        )

    # 5. Call Gemini API asynchronously
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        temperature=0.7,
        max_output_tokens=2048,
    )

    try:
        try:
            response = await client.aio.models.generate_content(
                model=model_name,
                contents=combined_prompt,
                config=config
            )
        except errors.APIError as gen_err:
            gen_code = getattr(gen_err, "code", None)
            gen_msg = str(gen_err)
            # If the user-selected model is deprecated (404) or experiencing high demand (503),
            # gracefully attempt fallback to gemini-flash-lite-latest so the user's request succeeds
            if (gen_code in (404, 503) or "NOT_FOUND" in gen_msg or "UNAVAILABLE" in gen_msg) and model_name != "gemini-flash-lite-latest":
                response = await client.aio.models.generate_content(
                    model="gemini-flash-lite-latest",
                    contents=combined_prompt,
                    config=config
                )
                model_name = "gemini-flash-lite-latest"
            else:
                raise gen_err

        reply_text = response.text or ""
        if not reply_text:
            finish_reason = None
            if response.candidates:
                finish_reason = getattr(response.candidates[0], "finish_reason", None)
            if finish_reason:
                reply_text = f"The AI advisor could not generate a response (finish reason: {finish_reason}). Please rephrase your question."
            else:
                reply_text = "The AI advisor returned an empty response. Please try rephrasing your question."

        return AIChatResponse(
            status="success",
            model=model_name,
            reply=reply_text,
            has_environmental_context=has_context
        )

    except errors.APIError as exc:
        err_msg = str(exc)
        err_code = getattr(exc, "code", None)
        sanitized = sanitize_error(err_msg, api_key)

        # Quota limits / Rate limits (Free Tier)
        if err_code == 429 or "RESOURCE_EXHAUSTED" in err_msg or "quota" in err_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Gemini API free-tier quota or rate limit exceeded. Please wait a moment before trying again."
            )

        # Invalid API Key / Authentication
        if "API key not valid" in err_msg or "API_KEY_INVALID" in err_msg or err_code in (401, 403):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Gemini API authentication failed: Provided GEMINI_API_KEY is invalid or inactive. Please verify your key in Google AI Studio."
            )

        # Model not found / Unsupported model
        if err_code == 404 or "NOT_FOUND" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Configured Gemini model '{model_name}' was not found or is unsupported on the free tier. Check GEMINI_MODEL in backend/.env."
            )

        # Invalid arguments / request schema
        if err_code == 400 or "INVALID_ARGUMENT" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Gemini API rejected request: {sanitized}"
            )

        # General remote API error
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini API error (HTTP {err_code or 502}): {sanitized}"
        )

    except (httpx.TimeoutException, asyncio.TimeoutError):
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Gemini AI request timed out. Please try again later."
        )

    except Exception as exc:
        clean_err = sanitize_error(str(exc), api_key)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unexpected error communicating with Gemini AI: {clean_err}"
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
