/**
 * ==========================================================================
 * Urban Air Quality Assistance - Core Client JavaScript
 * 
 * Features:
 * 1. Mobile Navigation Toggle - Handles mobile menu open/close interaction.
 * 2. Smooth Scrolling - Smoothly scrolls to section IDs with sticky header offset.
 * 3. Active Link Highlighting - Dynamically highlights current section in nav (ScrollSpy).
 * 4. Location Search & Sync - Validates user city input, confirms selection,
 *    and updates Dashboard & Weather displays (clearly marked as Demo Data – Not Live).
 * 5. Interactive AQI Dashboard - Displays demo AQI values, dynamically assigns
 *    AQI categories (Good, Satisfactory, Moderate, Poor, Very Poor), updates health
 *    recommendations, and highlights matching levels on the interactive visual scale.
 * 6. Interactive Weather Dashboard - Displays demo weather information for the
 *    selected city (Temperature, Feels Like, Humidity, Wind Speed, Visibility, Pressure),
 *    toggles weather conditions (Sunny, Cloudy, Rainy), and renders a functional 5-day forecast.
 * 7. Modular API Architecture - Structured for plug-and-play live AQI & Weather API integration.
 * ==========================================================================
 */

// Global tracking for the active city, demo AQI level, and weather condition
let currentSelectedCity = "Central Metro District";
let currentDemoAQI = 42;
let currentActiveCondition = "sunny";

// Active city coordinates for live Open-Meteo weather fetching
let currentCityCoords = {
    name: "Central Metro District",
    country: "",
    latitude: 28.6139,
    longitude: 77.2090
};
let lastFetchedWeatherData = null;
let isWeatherInSimulationMode = false;

// Active live environmental telemetry cache (populated by Open-Meteo live city searches)
let activeLiveTelemetry = null;

// Leaflet Map Instances & Marker Registry
let leafletMapInstance = null;
const stationMarkers = {};

/**
 * Sample Environmental Pollution Monitoring Stations (Demo Data – Not Live)
 * Covers four standard color-coded tiers:
 * - Green: Good (AQI 0 – 50)
 * - Yellow: Moderate (AQI 51 – 200)
 * - Orange: Poor (AQI 201 – 300)
 * - Red: Very Poor (AQI 301+)
 */
const SAMPLE_MAP_STATIONS = [
    {
        id: 'botanical-park',
        name: 'Botanical Eco Park',
        city: 'Green Zone',
        lat: 28.5672,
        lng: 77.1685,
        aqi: 32,
        category: 'Good',
        color: 'green',
        pm25: '7.8',
        pm10: '14.5',
        weather: 'sunny',
        recommendation: 'Optimal air quality. Ideal for morning walks, jogging, and outdoor exercise.'
    },
    {
        id: 'riverside-zone',
        name: 'Riverside Residential Zone',
        city: 'Riverside',
        lat: 28.6015,
        lng: 77.2550,
        aqi: 38,
        category: 'Good',
        color: 'green',
        pm25: '9.5',
        pm10: '18.2',
        weather: 'sunny',
        recommendation: 'Clean fresh air. Safe for all outdoor activities and natural room ventilation.'
    },
    {
        id: 'central-metro',
        name: 'Central Metro Station',
        city: 'Central District',
        lat: 28.6328,
        lng: 77.2195,
        aqi: 128,
        category: 'Moderate',
        color: 'yellow',
        pm25: '52.0',
        pm10: '98.5',
        weather: 'sunny',
        recommendation: 'Moderate air pollution. Sensitive groups (asthma, seniors) should limit prolonged outdoor exertion.'
    },
    {
        id: 'commercial-plaza',
        name: 'Downtown Commercial Plaza',
        city: 'Business District',
        lat: 28.6250,
        lng: 77.2080,
        aqi: 165,
        category: 'Moderate',
        color: 'yellow',
        pm25: '78.5',
        pm10: '135.0',
        weather: 'cloudy',
        recommendation: 'Elevated traffic emissions. Reduce heavy outdoor cardio; keep car ventilation recirculated.'
    },
    {
        id: 'highway-junction',
        name: 'Highway Express Junction',
        city: 'Highway Corridor',
        lat: 28.6650,
        lng: 77.2720,
        aqi: 224,
        category: 'Poor',
        color: 'orange',
        pm25: '124.0',
        pm10: '210.0',
        weather: 'cloudy',
        recommendation: 'Unhealthy air from diesel combustion. Wear an N95 respirator when outdoors.'
    },
    {
        id: 'old-town-transit',
        name: 'Old Town Transit Hub',
        city: 'Old Quarter',
        lat: 28.6560,
        lng: 77.2300,
        aqi: 275,
        category: 'Poor',
        color: 'orange',
        pm25: '165.0',
        pm10: '260.0',
        weather: 'cloudy',
        recommendation: 'Heavy urban smog. High-risk groups must avoid outdoor exposure; use HEPA air purifiers indoors.'
    },
    {
        id: 'industrial-corridor',
        name: 'Industrial Corridor 9',
        city: 'Manufacturing Zone',
        lat: 28.6950,
        lng: 77.1450,
        aqi: 342,
        category: 'Very Poor',
        color: 'red',
        pm25: '252.0',
        pm10: '375.0',
        weather: 'cloudy',
        recommendation: 'Hazardous air warning! Avoid all outdoor exertion; seal windows and run indoor air filters.'
    },
    {
        id: 'refinery-district',
        name: 'Petrochemical Refinery Area',
        city: 'Heavy Industry Zone',
        lat: 28.5200,
        lng: 77.2950,
        aqi: 390,
        category: 'Very Poor',
        color: 'red',
        pm25: '298.0',
        pm10: '430.0',
        weather: 'cloudy',
        recommendation: 'Severe chemical and fine particulate concentration. Mandatory respirators; stay indoors.'
    },
    // Global Metropolises Available via Location Search
    {
        id: 'london',
        name: 'London Central Station',
        city: 'London',
        lat: 51.5074,
        lng: -0.1278,
        aqi: 48,
        category: 'Good',
        color: 'green',
        pm25: '10.2',
        pm10: '18.0',
        weather: 'rainy',
        recommendation: 'Good air quality with overcast sky and light precipitation.'
    },
    {
        id: 'new-york',
        name: 'New York Manhattan Monitor',
        city: 'New York',
        lat: 40.7128,
        lng: -74.0060,
        aqi: 42,
        category: 'Good',
        color: 'green',
        pm25: '8.9',
        pm10: '16.5',
        weather: 'sunny',
        recommendation: 'Clean coastal breeze. Safe for all outdoor activities.'
    },
    {
        id: 'paris',
        name: 'Paris Île-de-France Station',
        city: 'Paris',
        lat: 48.8566,
        lng: 2.3522,
        aqi: 68,
        category: 'Moderate',
        color: 'yellow',
        pm25: '21.0',
        pm10: '38.0',
        weather: 'cloudy',
        recommendation: 'Satisfactory to moderate air quality. Minor discomfort for sensitive individuals.'
    },
    {
        id: 'tokyo',
        name: 'Tokyo Shinjuku Environmental Monitor',
        city: 'Tokyo',
        lat: 35.6762,
        lng: 139.6503,
        aqi: 36,
        category: 'Good',
        color: 'green',
        pm25: '7.5',
        pm10: '15.0',
        weather: 'sunny',
        recommendation: 'Optimal urban air quality with excellent visibility.'
    },
    {
        id: 'delhi',
        name: 'Delhi Anand Vihar Monitor',
        city: 'Delhi',
        lat: 28.6139,
        lng: 77.2090,
        aqi: 318,
        category: 'Very Poor',
        color: 'red',
        pm25: '235.0',
        pm10: '350.0',
        weather: 'cloudy',
        recommendation: 'Hazardous air quality. Wear N95 masks outdoors and keep windows closed.'
    },
    {
        id: 'mumbai',
        name: 'Mumbai Bandra-Kurla Complex',
        city: 'Mumbai',
        lat: 19.0760,
        lng: 72.8777,
        aqi: 168,
        category: 'Moderate',
        color: 'yellow',
        pm25: '82.0',
        pm10: '145.0',
        weather: 'cloudy',
        recommendation: 'Moderate coastal haze. Sensitive individuals should reduce prolonged exertion.'
    },
    {
        id: 'sydney',
        name: 'Sydney Harbour Observatory',
        city: 'Sydney',
        lat: -33.8688,
        lng: 151.2093,
        aqi: 28,
        category: 'Good',
        color: 'green',
        pm25: '5.4',
        pm10: '11.2',
        weather: 'sunny',
        recommendation: 'Pristine ocean air quality. Perfect for all outdoor recreation.'
    },
    {
        id: 'los-angeles',
        name: 'Los Angeles Downtown Station',
        city: 'Los Angeles',
        lat: 34.0522,
        lng: -118.2437,
        aqi: 115,
        category: 'Moderate',
        color: 'yellow',
        pm25: '41.0',
        pm10: '78.0',
        weather: 'sunny',
        recommendation: 'Moderate basin inversion. Limit heavy afternoon outdoor exercise.'
    }
];

/**
 * Centralized AQI Definition Data Structure
 * Standardized across 5 ambient air quality categories:
 * - Good (0 – 50)
 * - Satisfactory (51 – 100)
 * - Moderate (101 – 200)
 * - Poor (201 – 300)
 * - Very Poor (301 – 500+)
 */
const AQI_STANDARDS = [
    {
        key: 'good',
        name: 'Good',
        min: 0,
        max: 50,
        badgeClass: 'status-good',
        colorHex: '#10b981',
        bgLightHex: '#ecfdf5',
        rangeText: 'Range: 0 – 50 • Minimal impact',
        shortAdvice: 'Ideal for outdoor activities. Enjoy fresh air!',
        fullAdvice: 'Air quality is considered satisfactory, and air pollution poses little or no risk. Ideal for all outdoor exercises, running, cycling, and family recreation.',
        defaultDemoVal: 42,
        defaultPM25: '9.8',
        defaultPM10: '18.2'
    },
    {
        key: 'moderate',
        name: 'Moderate',
        min: 51,
        max: 100,
        badgeClass: 'status-moderate',
        colorHex: '#eab308',
        bgLightHex: '#fef9c3',
        rangeText: 'Range: 51 – 100 • Acceptable quality',
        shortAdvice: 'Acceptable air. Very sensitive people should monitor symptoms.',
        fullAdvice: 'Air quality is acceptable for most people. Unusually sensitive individuals with respiratory allergies or asthma should monitor symptoms and consider moderate outdoor exertion.',
        defaultDemoVal: 78,
        defaultPM25: '24.5',
        defaultPM10: '48.0'
    },
    {
        key: 'unhealthy-sensitive',
        name: 'Unhealthy for Sensitive Groups',
        min: 101,
        max: 150,
        badgeClass: 'status-poor',
        colorHex: '#f97316',
        bgLightHex: '#ffedd5',
        rangeText: 'Range: 101 – 150 • Discomfort for sensitive groups',
        shortAdvice: 'Caution: Children, seniors and asthma patients limit heavy exertion.',
        fullAdvice: 'Members of sensitive groups (children, seniors, individuals with asthma, COPD or heart conditions) may experience breathing discomfort. Limit heavy or prolonged outdoor exertion.',
        defaultDemoVal: 125,
        defaultPM25: '45.2',
        defaultPM10: '88.0'
    },
    {
        key: 'unhealthy',
        name: 'Unhealthy',
        min: 151,
        max: 200,
        badgeClass: 'status-very-poor',
        colorHex: '#ef4444',
        bgLightHex: '#fee2e2',
        rangeText: 'Range: 151 – 200 • Unhealthy for general public',
        shortAdvice: 'Unhealthy air. Avoid prolonged outdoor exertion; wear N95 mask.',
        fullAdvice: 'Unhealthy air quality. Increased likelihood of adverse health reactions for the general public and more serious effects on sensitive individuals. Wear protective N95 masks when outdoors.',
        defaultDemoVal: 175,
        defaultPM25: '105.0',
        defaultPM10: '160.0'
    },
    {
        key: 'very-unhealthy',
        name: 'Very Unhealthy',
        min: 201,
        max: 300,
        badgeClass: 'status-very-poor',
        colorHex: '#8b5cf6',
        bgLightHex: '#f3e8ff',
        rangeText: 'Range: 201 – 300 • Health alert: increased risk',
        shortAdvice: 'Health alert: Risk of health effects increased for everyone.',
        fullAdvice: 'Health alert: Risk of health effects is increased for everyone. Avoid prolonged outdoor exertion. Keep windows shut and run HEPA air purifiers.',
        defaultDemoVal: 240,
        defaultPM25: '185.0',
        defaultPM10: '260.0'
    },
    {
        key: 'hazardous',
        name: 'Hazardous',
        min: 301,
        max: 9999,
        badgeClass: 'status-very-poor',
        colorHex: '#881337',
        bgLightHex: '#ffe4e6',
        rangeText: 'Range: 301 – 500 • Emergency warning',
        shortAdvice: 'Hazardous emergency warning. Stay indoors with windows closed.',
        fullAdvice: 'Hazardous health advisory. Serious risk of respiratory distress and cardiovascular aggravation. Everyone should stay indoors, keep windows closed, and operate HEPA air purifiers.',
        defaultDemoVal: 365,
        defaultPM25: '285.4',
        defaultPM10: '410.0'
    }
];

/**
 * Standardized Weather Condition Profiles
 * Covers Sunny, Cloudy, and Rainy conditions with realistic atmospheric metrics
 * and a cohesive 5-day meteorological forecast.
 */
const WEATHER_PROFILES = {
    sunny: {
        conditionKey: 'sunny',
        conditionTitle: 'Mostly Sunny & Clear',
        iconType: 'sun',
        iconColor: '#0284c7',
        temp: 24,
        feelsLike: 25,
        feelsLikeDesc: 'Warm & pleasant skin comfort',
        humidity: 48,
        humidityDesc: 'Comfortable moisture level',
        windSpeed: 12,
        windDir: 'NE',
        windDesc: 'Gentle breeze from NE',
        visibility: 10,
        visibilityDesc: 'Clean, clear horizon view',
        pressure: 1014,
        pressureDesc: 'Stable high-pressure system',
        tempHigh: 26,
        tempLow: 17,
        precipitation: '0%',
        summary: 'Favorable meteorological conditions with calm winds and high atmospheric clarity.',
        forecast: [
            { day: 'Mon (Today)', condition: 'Sunny & Clear', icon: 'sun', high: 26, low: 17, aqi: 42, aqiStatus: 'Good' },
            { day: 'Tue', condition: 'Partly Cloudy', icon: 'cloud-sun', high: 25, low: 16, aqi: 48, aqiStatus: 'Good' },
            { day: 'Wed', condition: 'Light Showers', icon: 'rain', high: 22, low: 15, aqi: 35, aqiStatus: 'Good' },
            { day: 'Thu', condition: 'Passing Clouds', icon: 'cloud', high: 24, low: 16, aqi: 52, aqiStatus: 'Satisfactory' },
            { day: 'Fri', condition: 'Clear & Sunny', icon: 'sun', high: 27, low: 18, aqi: 40, aqiStatus: 'Good' }
        ]
    },
    cloudy: {
        conditionKey: 'cloudy',
        conditionTitle: 'Overcast & Cloudy',
        iconType: 'cloud',
        iconColor: '#64748b',
        temp: 20,
        feelsLike: 19,
        feelsLikeDesc: 'Cool breeze, comfortable layer',
        humidity: 68,
        humidityDesc: 'Moderate to high moisture',
        windSpeed: 18,
        windDir: 'ENE',
        windDesc: 'Moderate breeze from ENE',
        visibility: 8,
        visibilityDesc: 'Mild haze across skyline',
        pressure: 1009,
        pressureDesc: 'Falling atmospheric pressure',
        tempHigh: 22,
        tempLow: 15,
        precipitation: '20%',
        summary: 'Dense cloud cover shielding direct solar radiation with lower thermal convection.',
        forecast: [
            { day: 'Mon (Today)', condition: 'Overcast', icon: 'cloud', high: 21, low: 15, aqi: 58, aqiStatus: 'Satisfactory' },
            { day: 'Tue', condition: 'Scattered Rain', icon: 'rain', high: 19, low: 14, aqi: 45, aqiStatus: 'Good' },
            { day: 'Wed', condition: 'Broken Clouds', icon: 'cloud-sun', high: 22, low: 15, aqi: 62, aqiStatus: 'Satisfactory' },
            { day: 'Thu', condition: 'Mostly Cloudy', icon: 'cloud', high: 23, low: 16, aqi: 70, aqiStatus: 'Satisfactory' },
            { day: 'Fri', condition: 'Clearing Skies', icon: 'sun', high: 25, low: 17, aqi: 50, aqiStatus: 'Good' }
        ]
    },
    rainy: {
        conditionKey: 'rainy',
        conditionTitle: 'Rainy & Showers',
        iconType: 'rain',
        iconColor: '#0284c7',
        temp: 18,
        feelsLike: 17,
        feelsLikeDesc: 'Cool, damp atmospheric conditions',
        humidity: 88,
        humidityDesc: 'High moisture & condensation',
        windSpeed: 24,
        windDir: 'NNE',
        windDesc: 'Brisk gusty wind from NNE',
        visibility: 6,
        visibilityDesc: 'Reduced visibility during rainfall',
        pressure: 1002,
        pressureDesc: 'Low-pressure convective trough',
        tempHigh: 19,
        tempLow: 14,
        precipitation: '85%',
        summary: 'Precipitation cleansing airborne particulate matter and washing out urban pollutants.',
        forecast: [
            { day: 'Mon (Today)', condition: 'Heavy Rain', icon: 'rain', high: 18, low: 14, aqi: 28, aqiStatus: 'Good' },
            { day: 'Tue', condition: 'Intermittent Showers', icon: 'rain', high: 19, low: 13, aqi: 32, aqiStatus: 'Good' },
            { day: 'Wed', condition: 'Drizzle to Sun', icon: 'cloud-sun', high: 21, low: 15, aqi: 40, aqiStatus: 'Good' },
            { day: 'Thu', condition: 'Partly Cloudy', icon: 'cloud-sun', high: 23, low: 16, aqi: 46, aqiStatus: 'Good' },
            { day: 'Fri', condition: 'Sunny & Mild', icon: 'sun', high: 25, low: 17, aqi: 38, aqiStatus: 'Good' }
        ]
    }
};

// Wait until the DOM content is fully loaded before executing scripts
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Dynamic Styles (Mobile Nav, Alerts, Location Banners)
    injectDynamicStyles();

    // 2. Initialize Mobile Navigation Menu Toggle
    initMobileNav();

    // 3. Initialize Smooth Scrolling for Navigation Links
    initSmoothScrolling();

    // 4. Initialize Active Link Highlighting on Scroll (ScrollSpy)
    initScrollSpy();

    // 5. Initialize Location Search Functionality (Home & Pollution Map)
    initLocationSearch();

    // 6. Initialize AQI Dashboard Interactivity & Visual Scale
    initAQIInteractivity();

    // 7. Initialize Weather Dashboard Interactivity & Forecast
    initWeatherInteractivity();

    // 8. Initialize AI Assistant Chat Interface (Educational Demo Mode)
    initChatAssistant();

    // 9. Initialize Interactive Pollution Map (Leaflet.js + OpenStreetMap)
    initPollutionMap();

    // 10. Initialize Family Air Safety Advisor Module
    initFamilyAirSafetyAdvisor();

    // 11. Initial live air quality retrieval for Understand Your Air Quality section
    loadLiveAirQualityForCurrentCity();
});

/**
 * Injects dynamic CSS rules for active nav links, mobile menu toggle,
 * search validation feedback alerts, and the dashboard location banner.
 */
function injectDynamicStyles() {
    if (document.getElementById('aq-dynamic-styles')) return;

    const style = document.createElement('style');
    style.id = 'aq-dynamic-styles';
    style.textContent = `
        /* ==========================================================================
           Active Navigation Link Style
           ========================================================================== */
        .nav-link.active {
            color: var(--primary-blue-dark) !important;
            background-color: var(--primary-blue-light) !important;
            font-weight: 700 !important;
            box-shadow: 0 1px 3px rgba(2, 132, 199, 0.2);
        }

        /* ==========================================================================
           Search Validation & Feedback Alerts
           ========================================================================== */
        .search-feedback {
            display: none;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem 1.15rem;
            border-radius: var(--radius-md);
            font-size: 0.9rem;
            margin-top: 0.85rem;
            width: 100%;
            max-width: 580px;
            box-shadow: var(--shadow-sm);
            line-height: 1.45;
        }

        .search-feedback.visible {
            display: flex;
            animation: feedbackSlide 0.25s ease-out forwards;
        }

        @keyframes feedbackSlide {
            from {
                opacity: 0;
                transform: translateY(-8px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        .search-feedback.is-error {
            background-color: #fef2f2;
            border: 1px solid #fca5a5;
            color: #991b1b;
        }

        .search-feedback.is-error svg {
            color: #ef4444;
            flex-shrink: 0;
        }

        .search-feedback.is-success {
            background-color: #f0fdf4;
            border: 1px solid #86efac;
            color: #166534;
        }

        .search-feedback.is-success svg {
            color: #10b981;
            flex-shrink: 0;
        }

        .feedback-demo-tag {
            display: inline-flex;
            align-items: center;
            background-color: #e0f2fe;
            color: #0369a1;
            font-size: 0.75rem;
            font-weight: 600;
            padding: 0.15rem 0.55rem;
            border-radius: var(--radius-full);
            margin-left: 0.35rem;
            border: 1px solid #bae6fd;
            white-space: nowrap;
        }

        .search-bar.input-has-error,
        .map-search-form.input-has-error {
            border-color: #ef4444 !important;
            box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.2) !important;
            animation: inputShake 0.35s ease-in-out;
        }

        @keyframes inputShake {
            0%, 100% { transform: translateX(0); }
            20%, 60% { transform: translateX(-4px); }
            40%, 80% { transform: translateX(4px); }
        }

        /* ==========================================================================
           Dashboard Active Location Banner
           ========================================================================== */
        .dashboard-location-banner {
            background: linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%);
            border: 1px solid #bae6fd;
            border-radius: var(--radius-md);
            padding: 0.85rem 1.25rem;
            margin-bottom: 1.75rem;
            box-shadow: var(--shadow-sm);
            transition: all 0.35s ease;
        }

        .dashboard-location-banner.banner-pulse {
            animation: locationBannerPulse 1.2s ease-out;
        }

        @keyframes locationBannerPulse {
            0% {
                box-shadow: 0 0 0 0 rgba(2, 132, 199, 0.5);
                border-color: var(--primary-blue);
            }
            50% {
                box-shadow: 0 0 0 8px rgba(2, 132, 199, 0);
                border-color: var(--primary-blue);
            }
            100% {
                box-shadow: var(--shadow-sm);
                border-color: #bae6fd;
            }
        }

        .location-banner-main {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 0.75rem;
        }

        .location-banner-left {
            display: flex;
            align-items: center;
            gap: 0.75rem;
        }

        .location-pin-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            background-color: #ffffff;
            color: var(--primary-blue);
            border: 1px solid #bae6fd;
            flex-shrink: 0;
            box-shadow: var(--shadow-sm);
        }

        .location-text-group {
            display: flex;
            align-items: baseline;
            gap: 0.5rem;
            flex-wrap: wrap;
        }

        .location-label {
            font-size: 0.85rem;
            color: var(--text-secondary);
            font-weight: 500;
        }

        .location-city-name {
            font-size: 1.2rem;
            font-weight: 700;
            color: var(--primary-blue-dark);
            letter-spacing: -0.01em;
        }

        .location-banner-right .demo-tag {
            background-color: #ffffff;
        }
    `;
    document.head.appendChild(style);
}

/**
 * Initializes the mobile navigation menu toggle button and interactions.
 */
function initMobileNav() {
    const navbar = document.querySelector('nav.navbar');
    const navLinks = document.querySelector('.nav-links');

    if (!navbar || !navLinks) return;

    let toggleBtn = document.getElementById('nav-toggle-btn') || navbar.querySelector('.nav-toggle-btn');
    const brand = document.querySelector('.brand');

    // Dynamic fallback if toggle button is missing from static markup
    if (!toggleBtn) {
        let headerRow = navbar.querySelector('.navbar-header-row');
        if (!headerRow && brand) {
            headerRow = document.createElement('div');
            headerRow.className = 'navbar-header-row';
            navbar.insertBefore(headerRow, navLinks);
            headerRow.appendChild(brand);
        }

        toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.id = 'nav-toggle-btn';
        toggleBtn.className = 'nav-toggle-btn';
        toggleBtn.setAttribute('aria-label', 'Toggle navigation menu');
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.innerHTML = `
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
        `;

        (headerRow || navbar).appendChild(toggleBtn);
    }

    // Toggle button click listener
    toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = navLinks.classList.toggle('is-open');
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });

    // Close mobile menu when clicking outside
    document.addEventListener('click', (e) => {
        if (!navbar.contains(e.target) && navLinks.classList.contains('is-open')) {
            navLinks.classList.remove('is-open');
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    });

    // Close mobile menu when any navigation link is clicked
    navLinks.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            if (navLinks.classList.contains('is-open')) {
                navLinks.classList.remove('is-open');
                toggleBtn.setAttribute('aria-expanded', 'false');
            }
        });
    });

    // Reset when resizing above tablet breakpoint (860px)
    window.addEventListener('resize', () => {
        if (window.innerWidth > 860 && navLinks.classList.contains('is-open')) {
            navLinks.classList.remove('is-open');
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    });
}

/**
 * Initializes smooth scrolling with sticky header compensation for all in-page anchors.
 */
function initSmoothScrolling() {
    const anchorLinks = document.querySelectorAll('a[href^="#"]');

    anchorLinks.forEach(link => {
        link.addEventListener('click', (event) => {
            const href = link.getAttribute('href');
            if (!href || href === '#') return;

            const targetElement = document.querySelector(href);
            if (targetElement) {
                event.preventDefault();
                scrollToTargetElement(targetElement);

                if (history.pushState) {
                    history.pushState(null, null, href);
                }
            }
        });
    });
}

/**
 * Utility function to smoothly scroll to any element with sticky header compensation.
 */
function scrollToTargetElement(targetElement) {
    if (!targetElement) return;

    const header = document.querySelector('header.site-header');
    const headerOffset = header ? header.offsetHeight + 16 : 80;

    const elementPosition = targetElement.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
    });

    const navLinks = document.querySelector('.nav-links');
    const toggleBtn = document.querySelector('.nav-toggle-btn');
    if (navLinks && navLinks.classList.contains('is-open')) {
        navLinks.classList.remove('is-open');
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    }
}

/**
 * Initializes ScrollSpy using IntersectionObserver to highlight current section in nav.
 */
function initScrollSpy() {
    const sectionIds = ['home', 'dashboard', 'air-quality', 'weather', 'ai-assistant', 'family-air-safety', 'pollution-map', 'about'];
    const sections = sectionIds
        .map(id => document.getElementById(id))
        .filter(el => el !== null);

    const navLinks = document.querySelectorAll('.nav-link');
    if (sections.length === 0 || navLinks.length === 0) return;

    function setActiveLink(activeId) {
        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href === `#${activeId}`) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    }

    const observerOptions = {
        root: null,
        rootMargin: '-20% 0px -60% 0px',
        threshold: 0
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                setActiveLink(entry.target.id);
                if (entry.target.id === 'pollution-map' && leafletMapInstance) {
                    leafletMapInstance.invalidateSize();
                }
            }
        });
    }, observerOptions);

    sections.forEach(section => observer.observe(section));

    window.addEventListener('scroll', () => {
        if (window.pageYOffset < 100) {
            setActiveLink('home');
        }
    }, { passive: true });

    const initialHash = window.location.hash.replace('#', '');
    if (initialHash && sectionIds.includes(initialHash)) {
        setActiveLink(initialHash);
    } else {
        setActiveLink('home');
    }
}

/**
 * ==========================================================================
 * Location Search & Backend API Integration (FastAPI + Open-Meteo)
 * ==========================================================================
 */

// FastAPI Backend Base URL
// - Production (Render): https://urban-air-quality-assistance-api.onrender.com
// - Local development override:
//   1. Add query parameter: ?api=local (e.g., index.html?api=local)
//   2. Or set window.AIR_QUALITY_BACKEND_URL = 'http://127.0.0.1:8000'
const PRODUCTION_BACKEND_URL = 'https://urban-air-quality-assistance-api.onrender.com';
const LOCAL_BACKEND_URL = 'http://127.0.0.1:8000';

function resolveBackendBaseUrl() {
    if (typeof window !== 'undefined') {
        if (window.AIR_QUALITY_BACKEND_URL) {
            return window.AIR_QUALITY_BACKEND_URL;
        }
        try {
            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get('api') === 'local' || urlParams.get('local') === '1') {
                return LOCAL_BACKEND_URL;
            }
        } catch (_) {}
    }
    return PRODUCTION_BACKEND_URL;
}

const BACKEND_BASE_URL = resolveBackendBaseUrl();

/**
 * Escapes HTML characters to prevent XSS.
 */
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Formats Markdown text into safe, semantic HTML.
 * Handles headings, bold/italics, bullet lists, dividers, and paragraphs.
 */
function formatMarkdownReport(markdownText) {
    if (!markdownText) return '';

    let text = String(markdownText).replace(/\r\n/g, '\n');
    text = escapeHtml(text);

    // Horizontal dividers
    text = text.replace(/^[*-]{3,}$/gm, '<hr class="report-divider">');

    // Headings
    text = text.replace(/^#### (.*?)$/gm, '<h5 class="report-heading-sm">$1</h5>');
    text = text.replace(/^### (.*?)$/gm, '<h4 class="report-heading-md">$1</h4>');
    text = text.replace(/^## (.*?)$/gm, '<h3 class="report-heading-lg">$1</h3>');
    text = text.replace(/^# (.*?)$/gm, '<h2 class="report-heading-xl">$1</h2>');

    // Bold & Italics
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__(.*?)__/g, '<strong>$1</strong>');
    text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
    text = text.replace(/_([^_]+)_/g, '<em>$1</em>');

    // Lists
    const lines = text.split('\n');
    const processedLines = [];
    let inList = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const bulletMatch = line.match(/^(\s*)[*-]\s+(.*)$/);

        if (bulletMatch) {
            if (!inList) {
                processedLines.push('<ul class="report-list">');
                inList = true;
            }
            processedLines.push(`<li>${bulletMatch[2]}</li>`);
        } else {
            if (inList) {
                processedLines.push('</ul>');
                inList = false;
            }
            processedLines.push(line);
        }
    }
    if (inList) {
        processedLines.push('</ul>');
    }

    text = processedLines.join('\n');

    // Paragraphs
    const blocks = text.split(/\n\n+/);
    const htmlBlocks = blocks.map(block => {
        const trimmed = block.trim();
        if (!trimmed) return '';
        if (/^<(h[2-5]|ul|ol|hr|div|blockquote)/i.test(trimmed)) {
            return trimmed;
        }
        return `<p>${trimmed.replace(/\n/g, '<br>')}</p>`;
    });

    return htmlBlocks.filter(Boolean).join('');
}

/**
 * Calls FastAPI backend /ai/chat endpoint to consult Gemini AI.
 *
 * @param {string} message - User question or query
 * @param {object|null} context - Optional environmental or travel context
 * @returns {Promise<{status: string, model: string, reply: string, has_environmental_context: boolean}>}
 */
async function fetchGeminiAIChat(message, context = null) {
    const url = `${BACKEND_BASE_URL}/ai/chat`;
    const payload = {
        message: message,
        context: context || null
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            let errorDetail = `AI Service Error (HTTP ${response.status})`;
            try {
                const errData = await response.json();
                if (errData && errData.detail) {
                    errorDetail = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
                }
            } catch (_) {}

            if (response.status === 503) {
                throw new Error(`Gemini API Key Missing: ${errorDetail}`);
            } else if (response.status === 429) {
                throw new Error(`Gemini AI Free-Tier Quota Limit reached: The free tier request rate was exceeded. Please wait a moment and try again.`);
            } else if (response.status === 502) {
                throw new Error(`Gemini AI Service Error: ${errorDetail}`);
            } else if (response.status === 504) {
                throw new Error(`Gemini AI Request Timed Out: The model took too long to respond. Please try again.`);
            }
            throw new Error(errorDetail);
        }

        return await response.json();
    } catch (err) {
        if (err.message && (err.message.includes('Failed to fetch') || err.message.includes('NetworkError'))) {
            throw new Error(`Cannot connect to FastAPI backend at ${BACKEND_BASE_URL}. Please ensure the backend service is running and accessible.`);
        }
        throw err;
    }
}

/**
 * Calls FastAPI backend /geocode endpoint to search cities worldwide.
 */
async function fetchCityGeocode(cityName, count = 8) {
    const url = `${BACKEND_BASE_URL}/geocode?name=${encodeURIComponent(cityName)}&count=${count}`;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            let errorDetail = `Backend HTTP ${response.status}`;
            try {
                const errData = await response.json();
                if (errData && errData.detail) {
                    errorDetail = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
                }
            } catch (_) {}
            throw new Error(errorDetail);
        }
        return await response.json();
    } catch (err) {
        if (err.message && err.message.includes('Failed to fetch')) {
            throw new Error(`Unable to connect to FastAPI backend at ${BACKEND_BASE_URL}. Please ensure the backend service is running and accessible.`);
        }
        throw err;
    }
}

/**
 * Calls FastAPI backend /weather endpoint using latitude and longitude.
 */
async function fetchCityWeather(latitude, longitude) {
    const url = `${BACKEND_BASE_URL}/weather?latitude=${latitude}&longitude=${longitude}`;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            let errorDetail = `Weather HTTP ${response.status}`;
            try {
                const errData = await response.json();
                if (errData && errData.detail) {
                    errorDetail = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
                }
            } catch (_) {}
            throw new Error(errorDetail);
        }
        return await response.json();
    } catch (err) {
        if (err.message && err.message.includes('Failed to fetch')) {
            throw new Error(`Backend connection failed for /weather at ${BACKEND_BASE_URL}.`);
        }
        throw err;
    }
}

/**
 * Calls FastAPI backend /air-quality endpoint using latitude and longitude.
 */
async function fetchCityAirQuality(latitude, longitude) {
    const url = `${BACKEND_BASE_URL}/air-quality?latitude=${latitude}&longitude=${longitude}`;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            let errorDetail = `Air Quality HTTP ${response.status}`;
            try {
                const errData = await response.json();
                if (errData && errData.detail) {
                    errorDetail = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
                }
            } catch (_) {}
            throw new Error(errorDetail);
        }
        return await response.json();
    } catch (err) {
        if (err.message && err.message.includes('Failed to fetch')) {
            throw new Error(`Backend connection failed for /air-quality at ${BACKEND_BASE_URL}.`);
        }
        throw err;
    }
}

/**
 * Humidity descriptive text generator.
 */
function getLiveHumidityDesc(humidity) {
    const h = Number(humidity);
    if (isNaN(h)) return 'Moderate moisture level';
    if (h < 30) return 'Low / dry atmospheric moisture';
    if (h <= 60) return 'Comfortable & optimal range';
    if (h <= 80) return 'Humid conditions';
    return 'Very high humidity / muggy';
}

/**
 * Wind speed Beaufort descriptive text generator.
 */
function getLiveWindDesc(windSpeedKmh) {
    const w = Number(windSpeedKmh);
    if (isNaN(w)) return 'Gentle breeze';
    if (w < 1) return 'Calm conditions';
    if (w < 6) return 'Light air';
    if (w < 12) return 'Light breeze';
    if (w < 20) return 'Gentle breeze';
    if (w < 29) return 'Moderate breeze';
    if (w < 39) return 'Fresh breeze';
    if (w < 50) return 'Strong breeze';
    return 'High winds';
}

/**
 * Maps air quality category strings to UI theme badges and advisories.
 */
function getAQICategoryTheme(categoryName, aqiValue = 0) {
    const cat = String(categoryName || '').toLowerCase();
    if (cat.includes('good')) {
        return {
            badgeClass: 'status-good',
            colorHex: '#10b981',
            bgLightHex: '#ecfdf5',
            key: 'good',
            shortAdvice: 'Ideal air quality for all outdoor activities and exercise.',
            fullAdvice: 'Air quality is considered satisfactory, and air pollution poses little or no risk. Safe for all age groups to enjoy fresh outdoor air.'
        };
    }
    if (cat.includes('fair') || cat.includes('satisfactory')) {
        return {
            badgeClass: 'status-satisfactory',
            colorHex: '#0284c7',
            bgLightHex: '#e0f2fe',
            key: 'satisfactory',
            shortAdvice: 'Acceptable air quality. Very sensitive people should monitor symptoms.',
            fullAdvice: 'Air quality is acceptable for most people. Unusually sensitive individuals with respiratory allergies or asthma should monitor symptoms and limit prolonged heavy exertion.'
        };
    }
    if (cat.includes('moderate') || cat.includes('sensitive')) {
        return {
            badgeClass: 'status-moderate',
            colorHex: '#eab308',
            bgLightHex: '#fef9c3',
            key: 'moderate',
            shortAdvice: 'Caution: Children and seniors should limit prolonged heavy outdoor exertion.',
            fullAdvice: 'Members of sensitive groups (children, seniors, individuals with asthma, COPD or heart conditions) may experience breathing discomfort. Limit prolonged heavy outdoor exertion.'
        };
    }
    if (cat.includes('poor') || cat.includes('unhealthy')) {
        if (cat.includes('very poor') || cat.includes('very unhealthy') || aqiValue > 200) {
            return {
                badgeClass: 'status-very-poor',
                colorHex: '#ef4444',
                bgLightHex: '#fee2e2',
                key: 'very-poor',
                shortAdvice: 'Hazardous air warning. Stay indoors with windows closed and air purifiers on.',
                fullAdvice: 'Hazardous health advisory. Serious risk of respiratory distress and cardiovascular aggravation. Everyone should stay indoors, keep windows closed, and operate HEPA air purifiers.'
            };
        }
        return {
            badgeClass: 'status-poor',
            colorHex: '#f97316',
            bgLightHex: '#ffedd5',
            key: 'poor',
            shortAdvice: 'Unhealthy air. Avoid prolonged outdoor exertion; wear an N95 mask.',
            fullAdvice: 'Unhealthy air quality. Increased likelihood of adverse health reactions for the general public and more serious effects on sensitive individuals. Wear protective N95 masks when outdoors.'
        };
    }
    if (cat.includes('hazardous') || cat.includes('extreme')) {
        return {
            badgeClass: 'status-very-poor',
            colorHex: '#ef4444',
            bgLightHex: '#fee2e2',
            key: 'very-poor',
            shortAdvice: 'Hazardous air warning. Stay indoors with windows closed and air purifiers on.',
            fullAdvice: 'Hazardous health advisory. Serious risk of respiratory distress and cardiovascular aggravation. Everyone should stay indoors, keep windows closed, and operate HEPA air purifiers.'
        };
    }
    // Fallback based on numeric AQI
    return getAQICategory(aqiValue);
}

/**
 * Displays matching cities from the /geocode endpoint in the dropdown container.
 * Supports 'hero', 'weather', and 'map' contexts.
 */
function displayCitySearchResults(results, query, context = 'hero') {
    const suggestionsContainer = document.getElementById(
        context === 'weather' ? 'weather-city-suggestions' : 'hero-city-suggestions'
    );
    const feedbackContainer = document.getElementById(
        context === 'weather' ? 'weather-search-feedback' : (context === 'hero' ? 'hero-search-feedback' : 'map-search-feedback')
    );

    if (!results || results.length === 0) {
        if (suggestionsContainer) {
            suggestionsContainer.style.display = 'none';
            suggestionsContainer.innerHTML = '';
        }
        if (feedbackContainer) {
            feedbackContainer.className = 'search-feedback visible is-error';
            feedbackContainer.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <div>No matching cities found for "<strong>${escapeHtml(query)}</strong>". Please check the spelling or try another location name.</div>
            `;
        }
        return;
    }

    if (suggestionsContainer) {
        if (feedbackContainer) {
            feedbackContainer.className = 'search-feedback visible is-success';
            feedbackContainer.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <div>Found <strong>${results.length}</strong> matching location${results.length > 1 ? 's' : ''}. Select your city below to load live ${context === 'weather' ? 'weather' : 'data'}:</div>
            `;
        }

        suggestionsContainer.style.display = 'block';
        suggestionsContainer.innerHTML = `
            <div class="city-suggestions-header">
                <span>Matching Cities (${results.length}):</span>
                <small>Click to load live ${context === 'weather' ? 'Open-Meteo weather' : 'telemetry'}</small>
            </div>
            <div class="city-results-list" role="listbox" aria-label="City search results">
                ${results.map((city, idx) => `
                    <button type="button" class="city-result-btn" role="option" data-idx="${idx}">
                        <div class="city-name-wrap">
                            <span class="city-primary-name">${escapeHtml(city.name)}</span>
                            <span class="city-sub-country">${escapeHtml(city.admin1 ? city.admin1 + ', ' : '')}${escapeHtml(city.country || '')}</span>
                        </div>
                        <span class="city-geo-pill">${city.latitude >= 0 ? city.latitude.toFixed(2) + '°N' : Math.abs(city.latitude).toFixed(2) + '°S'}, ${city.longitude >= 0 ? city.longitude.toFixed(2) + '°E' : Math.abs(city.longitude).toFixed(2) + '°W'}</span>
                    </button>
                `).join('')}
            </div>
        `;

        // Attach click handlers to each suggestion button
        const buttons = suggestionsContainer.querySelectorAll('.city-result-btn');
        buttons.forEach((btn, index) => {
            btn.addEventListener('click', () => {
                const selectedCity = results[index];
                suggestionsContainer.style.display = 'none';
                if (context === 'weather') {
                    loadLiveWeatherForCity(selectedCity);
                } else {
                    loadLiveCityData(selectedCity);
                }
            });
        });
    }
}

/**
 * Updates all top-level data status badges across the Dashboard and Weather sections.
 * @param {'live' | 'demo' | 'error' | 'loading' | 'partial-weather' | 'partial-air'} mode
 * @param {object} [info]
 */
/**
 * Updates all top-level data status badges across the Dashboard, Weather, and Air Quality sections.
 * @param {'live' | 'demo' | 'error' | 'loading' | 'partial-weather' | 'partial-air'} mode
 * @param {object} [info]
 */
function updateDataStatusBadges(mode, info = {}) {
    const topBadge = document.getElementById('dashboard-section-status-badge');
    const bannerBadge = document.getElementById('dashboard-location-banner-tag');
    const weatherSectionBadge = document.getElementById('weather-section-status-badge');
    const weatherHeroTag = document.getElementById('weather-hero-data-tag');
    const weatherParamsTag = document.getElementById('weather-params-data-tag');
    const weatherForecastTag = document.getElementById('weather-forecast-data-tag');
    const airQualitySectionBadge = document.getElementById('air-quality-section-status-badge');
    const airQualityPollutantsTag = document.getElementById('air-quality-pollutants-tag');

    const demoSvg = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

    if (mode === 'live') {
        const liveHtml = `<span class="live-dot"></span> LIVE DATA – OPEN-METEO`;
        if (topBadge) {
            topBadge.className = 'live-tag live-active';
            topBadge.innerHTML = liveHtml;
            topBadge.title = 'Real-time telemetry loaded from Open-Meteo APIs';
        }
        if (bannerBadge) {
            bannerBadge.className = 'live-tag live-active';
            bannerBadge.innerHTML = liveHtml;
            bannerBadge.title = 'Real-time telemetry loaded from Open-Meteo APIs';
        }
        if (weatherSectionBadge) {
            weatherSectionBadge.className = 'live-tag live-active';
            weatherSectionBadge.innerHTML = liveHtml;
            weatherSectionBadge.title = 'Real-time telemetry loaded from Open-Meteo Forecast API';
        }
        if (airQualitySectionBadge) {
            airQualitySectionBadge.className = 'live-tag live-active';
            airQualitySectionBadge.innerHTML = liveHtml;
            airQualitySectionBadge.title = 'Real-time telemetry loaded from Open-Meteo Air Quality API';
        }
        if (airQualityPollutantsTag) {
            airQualityPollutantsTag.className = 'live-chip';
            airQualityPollutantsTag.innerHTML = '<span class="live-dot-sm"></span> Live Open-Meteo Pollutants';
        }

        const liveChip = '<span class="live-chip"><span class="live-dot-sm"></span> Live Open-Meteo</span>';
        if (weatherHeroTag) weatherHeroTag.innerHTML = liveChip;
        if (weatherParamsTag) weatherParamsTag.innerHTML = liveChip;
        if (weatherForecastTag) weatherForecastTag.innerHTML = liveChip;
        document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
            tag.innerHTML = '<span class="live-chip"><span class="live-dot-sm"></span> Live Weather</span>';
        });
    } else if (mode === 'error') {
        const errLabel = info.label || 'DATA UNAVAILABLE – API ERROR';
        const errHtml = `<span class="unavailable-dot"></span> ${errLabel}`;
        if (topBadge) {
            topBadge.className = 'status-badge-unavailable';
            topBadge.innerHTML = errHtml;
            topBadge.title = info.detail || 'Telemetry unavailable from Open-Meteo API';
        }
        if (bannerBadge) {
            bannerBadge.className = 'status-badge-unavailable';
            bannerBadge.innerHTML = errHtml;
            bannerBadge.title = info.detail || 'Telemetry unavailable from Open-Meteo API';
        }
        if (weatherSectionBadge) {
            weatherSectionBadge.className = 'status-badge-unavailable';
            weatherSectionBadge.innerHTML = errHtml;
            weatherSectionBadge.title = info.detail || 'Telemetry unavailable from Open-Meteo API';
        }
        if (airQualitySectionBadge) {
            airQualitySectionBadge.className = 'status-badge-unavailable';
            airQualitySectionBadge.innerHTML = `<span class="unavailable-dot"></span> AIR QUALITY UNAVAILABLE`;
            airQualitySectionBadge.title = info.detail || 'Air quality telemetry unavailable from Open-Meteo API';
        }
        if (airQualityPollutantsTag) {
            airQualityPollutantsTag.className = 'unavailable-chip';
            airQualityPollutantsTag.textContent = 'Pollutants Unavailable';
        }

        const unavailChip = '<span class="unavailable-chip">Weather Unavailable</span>';
        if (weatherHeroTag) weatherHeroTag.innerHTML = unavailChip;
        if (weatherParamsTag) weatherParamsTag.innerHTML = unavailChip;
        if (weatherForecastTag) weatherForecastTag.innerHTML = '<span class="unavailable-chip">Forecast Unavailable</span>';
        document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
            tag.innerHTML = '<span class="unavailable-chip">Unavailable</span>';
        });
    } else if (mode === 'partial-weather') {
        const partialHtml = `<span class="unavailable-dot"></span> PARTIAL DATA – AIR QUALITY UNAVAILABLE`;
        if (topBadge) {
            topBadge.className = 'status-badge-unavailable';
            topBadge.innerHTML = partialHtml;
            topBadge.title = 'Weather loaded; air quality API unavailable';
        }
        if (bannerBadge) {
            bannerBadge.className = 'status-badge-unavailable';
            bannerBadge.innerHTML = partialHtml;
            bannerBadge.title = 'Weather loaded; air quality API unavailable';
        }
        if (weatherSectionBadge) {
            weatherSectionBadge.className = 'live-tag live-active';
            weatherSectionBadge.innerHTML = `<span class="live-dot"></span> LIVE DATA – OPEN-METEO`;
            weatherSectionBadge.title = 'Weather loaded from Open-Meteo Forecast API';
        }
        if (airQualitySectionBadge) {
            airQualitySectionBadge.className = 'status-badge-unavailable';
            airQualitySectionBadge.innerHTML = `<span class="unavailable-dot"></span> AIR QUALITY UNAVAILABLE`;
            airQualitySectionBadge.title = 'Air quality API unavailable from Open-Meteo';
        }
        if (airQualityPollutantsTag) {
            airQualityPollutantsTag.className = 'unavailable-chip';
            airQualityPollutantsTag.textContent = 'Pollutants Unavailable';
        }
    } else if (mode === 'partial-air') {
        const partialHtml = `<span class="unavailable-dot"></span> PARTIAL DATA – WEATHER UNAVAILABLE`;
        if (topBadge) {
            topBadge.className = 'status-badge-unavailable';
            topBadge.innerHTML = partialHtml;
            topBadge.title = 'Air quality loaded; weather API unavailable';
        }
        if (bannerBadge) {
            bannerBadge.className = 'status-badge-unavailable';
            bannerBadge.innerHTML = partialHtml;
            bannerBadge.title = 'Air quality loaded; weather API unavailable';
        }
        if (weatherSectionBadge) {
            weatherSectionBadge.className = 'status-badge-unavailable';
            weatherSectionBadge.innerHTML = `<span class="unavailable-dot"></span> WEATHER UNAVAILABLE`;
            weatherSectionBadge.title = 'Weather data unavailable from Open-Meteo';
        }
        if (airQualitySectionBadge) {
            airQualitySectionBadge.className = 'live-tag live-active';
            airQualitySectionBadge.innerHTML = `<span class="live-dot"></span> LIVE DATA – OPEN-METEO`;
            airQualitySectionBadge.title = 'Air quality loaded from Open-Meteo Air Quality API';
        }
        if (airQualityPollutantsTag) {
            airQualityPollutantsTag.className = 'live-chip';
            airQualityPollutantsTag.innerHTML = '<span class="live-dot-sm"></span> Live Open-Meteo Pollutants';
        }
    } else if (mode === 'loading') {
        const loadHtml = `<span class="loading-spinner-sm"></span> FETCHING DATA...`;
        if (topBadge) {
            topBadge.className = 'demo-tag';
            topBadge.innerHTML = loadHtml;
        }
        if (bannerBadge) {
            bannerBadge.className = 'demo-tag';
            bannerBadge.innerHTML = loadHtml;
        }
        if (weatherSectionBadge) {
            weatherSectionBadge.className = 'demo-tag';
            weatherSectionBadge.innerHTML = `<span class="loading-spinner-sm"></span> FETCHING WEATHER...`;
        }
        if (airQualitySectionBadge) {
            airQualitySectionBadge.className = 'demo-tag';
            airQualitySectionBadge.innerHTML = `<span class="loading-spinner-sm"></span> FETCHING AIR QUALITY...`;
        }
        if (airQualityPollutantsTag) {
            airQualityPollutantsTag.className = 'loading-chip';
            airQualityPollutantsTag.innerHTML = '<span class="loading-spinner-sm"></span> Fetching Live Pollutants...';
        }
        const loadChip = '<span class="loading-chip"><span class="loading-spinner-sm"></span> Fetching Live Data...</span>';
        if (weatherHeroTag) weatherHeroTag.innerHTML = loadChip;
        if (weatherParamsTag) weatherParamsTag.innerHTML = loadChip;
        if (weatherForecastTag) weatherForecastTag.innerHTML = loadChip;
    } else {
        // 'demo' mode / simulation mode
        const demoHtml = `${demoSvg} DEMO DATA – SIMULATION MODE`;
        if (topBadge) {
            topBadge.className = 'demo-tag';
            topBadge.innerHTML = demoHtml;
            topBadge.title = 'Simulated demonstration values';
        }
        if (bannerBadge) {
            bannerBadge.className = 'demo-tag';
            bannerBadge.innerHTML = demoHtml;
            bannerBadge.title = 'Simulated demonstration values';
        }
        if (weatherSectionBadge) {
            weatherSectionBadge.className = 'demo-tag';
            weatherSectionBadge.innerHTML = demoHtml;
            weatherSectionBadge.title = 'Simulated demonstration values';
        }
        if (airQualitySectionBadge) {
            airQualitySectionBadge.className = 'demo-tag';
            airQualitySectionBadge.innerHTML = `${demoSvg} DEMO DATA – NOT LIVE`;
            airQualitySectionBadge.title = 'Simulated demonstration values';
        }
        if (airQualityPollutantsTag) {
            airQualityPollutantsTag.className = 'demo-subchip';
            airQualityPollutantsTag.textContent = 'DEMO DATA – NOT LIVE';
        }

        // Reset individual card demo chips
        const aqiChip = document.getElementById('dashboard-card-aqi-tag');
        if (aqiChip) aqiChip.innerHTML = 'Demo Data – Not Live';
        const tempChip = document.getElementById('dashboard-card-temp-tag');
        if (tempChip) tempChip.innerHTML = 'Demo Data – Not Live';
        const humChip = document.getElementById('dashboard-card-humidity-tag');
        if (humChip) humChip.innerHTML = 'Demo Data – Not Live';
        const windChip = document.getElementById('dashboard-card-wind-tag');
        if (windChip) windChip.innerHTML = 'Demo Data – Not Live';

        const demoSimTag = 'Demo Simulation – Not Live';
        if (weatherHeroTag) weatherHeroTag.innerHTML = demoSimTag;
        if (weatherParamsTag) weatherParamsTag.innerHTML = demoSimTag;
        if (weatherForecastTag) weatherForecastTag.innerHTML = demoSimTag;
        document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
            tag.innerHTML = demoSimTag;
        });

        const standardsRow = document.getElementById('dashboard-aqi-standards-row');
        if (standardsRow) standardsRow.style.display = 'none';

        // Clear live telemetry cache when in demo mode
        activeLiveTelemetry = null;
    }
}

/**
 * Renders live pollutant values (PM2.5, PM10, NO2, SO2, CO, O3) and units from the Open-Meteo Air Quality API.
 * Updates the Understand Your Air Quality cards and switches status badges to LIVE DATA – OPEN-METEO.
 * @param {object} airData - Full response from FastAPI /air-quality
 * @param {string} cityName - Name of the selected city
 */
function renderLivePollutantsData(airData, cityName = currentSelectedCity) {
    if (!airData) {
        setPollutantsUnavailable();
        return;
    }

    const pollutants = airData.pollutants || {};
    const aqiStandards = airData.aqi_standards || {};
    const usAqi = aqiStandards.us_aqi || {};

    const pollutantsConfig = [
        {
            key: 'pm2_5',
            id: 'pm25',
            fallbackUnit: 'µg/m³',
            evaluate: (val) => {
                if (val <= 12.0) return { text: 'Good (Within WHO limit)', class: 'status-good' };
                if (val <= 35.4) return { text: 'Moderate', class: 'status-moderate' };
                if (val <= 55.4) return { text: 'Unhealthy (Sensitive)', class: 'status-poor' };
                if (val <= 150.4) return { text: 'Unhealthy (General)', class: 'status-very-poor' };
                if (val <= 250.4) return { text: 'Very Unhealthy', class: 'status-very-poor' };
                return { text: 'Hazardous (Critical)', class: 'status-very-poor' };
            }
        },
        {
            key: 'pm10',
            id: 'pm10',
            fallbackUnit: 'µg/m³',
            evaluate: (val) => {
                if (val <= 54.0) return { text: 'Good (Clean air)', class: 'status-good' };
                if (val <= 154.0) return { text: 'Moderate dust level', class: 'status-moderate' };
                if (val <= 254.0) return { text: 'Unhealthy (Sensitive)', class: 'status-poor' };
                if (val <= 354.0) return { text: 'Unhealthy (General)', class: 'status-very-poor' };
                return { text: 'Very Unhealthy / Severe', class: 'status-very-poor' };
            }
        },
        {
            key: 'nitrogen_dioxide',
            id: 'no2',
            fallbackUnit: 'µg/m³',
            evaluate: (val) => {
                if (val <= 53.0) return { text: 'Good (Low vehicular emissions)', class: 'status-good' };
                if (val <= 100.0) return { text: 'Moderate traffic fumes', class: 'status-moderate' };
                if (val <= 360.0) return { text: 'Unhealthy (Sensitive)', class: 'status-poor' };
                return { text: 'High exhaust concentration', class: 'status-very-poor' };
            }
        },
        {
            key: 'sulphur_dioxide',
            id: 'so2',
            fallbackUnit: 'µg/m³',
            evaluate: (val) => {
                if (val <= 35.0) return { text: 'Good (Clean industrial zone)', class: 'status-good' };
                if (val <= 75.0) return { text: 'Moderate industrial SO₂', class: 'status-moderate' };
                if (val <= 185.0) return { text: 'Unhealthy (Sensitive)', class: 'status-poor' };
                return { text: 'High industrial emissions', class: 'status-very-poor' };
            }
        },
        {
            key: 'carbon_monoxide',
            id: 'co',
            fallbackUnit: 'µg/m³',
            evaluate: (val) => {
                if (val <= 4400.0) return { text: 'Good (Normal combustion)', class: 'status-good' };
                if (val <= 9400.0) return { text: 'Moderate combustion', class: 'status-moderate' };
                if (val <= 12400.0) return { text: 'Unhealthy (Sensitive)', class: 'status-poor' };
                return { text: 'Elevated carbon concentration', class: 'status-very-poor' };
            }
        },
        {
            key: 'ozone',
            id: 'o3',
            fallbackUnit: 'µg/m³',
            evaluate: (val) => {
                if (val <= 54.0) return { text: 'Good (Clean ground-level air)', class: 'status-good' };
                if (val <= 70.0) return { text: 'Moderate photochemical levels', class: 'status-moderate' };
                if (val <= 85.0) return { text: 'Unhealthy (Sensitive)', class: 'status-poor' };
                return { text: 'High photochemical ozone', class: 'status-very-poor' };
            }
        }
    ];

    pollutantsConfig.forEach(item => {
        const pData = pollutants[item.key];
        const valElem = document.getElementById(`pollutant-val-${item.id}`);
        const unitElem = document.getElementById(`pollutant-unit-${item.id}`);
        const statusElem = document.getElementById(`pollutant-status-${item.id}`);
        const chipElem = document.getElementById(`pollutant-chip-${item.id}`);

        if (pData && pData.value !== null && pData.value !== undefined) {
            const rawVal = Number(pData.value);
            const displayVal = !isNaN(rawVal) ? (Math.round(rawVal * 10) / 10) : pData.value;
            const displayUnit = pData.unit || item.fallbackUnit;

            if (valElem) valElem.textContent = displayVal;
            if (unitElem) unitElem.textContent = displayUnit;

            const assessment = item.evaluate(rawVal);
            if (statusElem) {
                statusElem.textContent = assessment.text;
                statusElem.className = `pollutant-status ${assessment.class}`;
            }
            if (chipElem) {
                chipElem.className = 'card-demo-chip live-chip';
                chipElem.innerHTML = '<span class="live-dot-sm"></span> Live Open-Meteo';
            }
        } else {
            if (valElem) valElem.textContent = '--';
            if (unitElem) unitElem.textContent = item.fallbackUnit;
            if (statusElem) {
                statusElem.textContent = 'Data Unavailable';
                statusElem.className = 'pollutant-status status-unavailable';
            }
            if (chipElem) {
                chipElem.className = 'card-demo-chip unavailable-chip';
                chipElem.textContent = 'Data Unavailable';
            }
        }
    });

    // Update Section Status Badge & Pollutants Subtitle Chip
    const airQualitySectionBadge = document.getElementById('air-quality-section-status-badge');
    if (airQualitySectionBadge) {
        airQualitySectionBadge.className = 'live-tag live-active';
        airQualitySectionBadge.innerHTML = '<span class="live-dot"></span> LIVE DATA – OPEN-METEO';
        airQualitySectionBadge.title = 'Real-time telemetry loaded from Open-Meteo Air Quality API';
    }
    const airQualityPollutantsTag = document.getElementById('air-quality-pollutants-tag');
    if (airQualityPollutantsTag) {
        airQualityPollutantsTag.className = 'live-chip';
        airQualityPollutantsTag.innerHTML = '<span class="live-dot-sm"></span> Live Open-Meteo Pollutants';
    }

    // Update Health Precautions based on live US AQI
    updateLiveHealthRecommendations(usAqi, cityName);
}

/**
 * Handles graceful error / unavailable state for Major Pollutants Analysis.
 */
function setPollutantsUnavailable() {
    const ids = ['pm25', 'pm10', 'no2', 'so2', 'co', 'o3'];
    ids.forEach(id => {
        const valElem = document.getElementById(`pollutant-val-${id}`);
        const statusElem = document.getElementById(`pollutant-status-${id}`);
        const chipElem = document.getElementById(`pollutant-chip-${id}`);

        if (valElem) valElem.textContent = '--';
        if (statusElem) {
            statusElem.textContent = 'Data Unavailable';
            statusElem.className = 'pollutant-status status-unavailable';
        }
        if (chipElem) {
            chipElem.className = 'card-demo-chip unavailable-chip';
            chipElem.textContent = 'Data Unavailable';
        }
    });

    const airQualitySectionBadge = document.getElementById('air-quality-section-status-badge');
    if (airQualitySectionBadge) {
        airQualitySectionBadge.className = 'status-badge-unavailable';
        airQualitySectionBadge.innerHTML = '<span class="unavailable-dot"></span> AIR QUALITY UNAVAILABLE';
        airQualitySectionBadge.title = 'Air quality telemetry unavailable from Open-Meteo';
    }

    const airQualityPollutantsTag = document.getElementById('air-quality-pollutants-tag');
    if (airQualityPollutantsTag) {
        airQualityPollutantsTag.className = 'unavailable-chip';
        airQualityPollutantsTag.textContent = 'Pollutants Unavailable';
    }

    // Reset health active banner
    const banner = document.getElementById('health-active-banner');
    if (banner) {
        banner.style.display = 'block';
        banner.style.borderLeftColor = '#94a3b8';
    }
    const badge = document.getElementById('health-banner-badge');
    if (badge) {
        badge.textContent = 'Telemetry Unavailable';
        badge.className = 'health-banner-badge status-unavailable';
    }
    const textElem = document.getElementById('health-banner-text');
    if (textElem) {
        textElem.textContent = 'Air quality telemetry is currently unavailable from Open-Meteo for this location. Informational guidance: sensitive individuals should monitor local municipal environmental advisories.';
    }

    const cards = document.querySelectorAll('.health-cards-grid .health-card');
    cards.forEach(card => card.classList.remove('is-active-advisory-card'));
}

/**
 * Updates the Health Precautions & Advisory Guide based on actual live US AQI.
 * Highlights the matching US EPA category card and presents an informational safety guidance banner.
 * @param {object} usAqi - us_aqi object from FastAPI response
 * @param {string} cityName - Name of the selected city
 */
function updateLiveHealthRecommendations(usAqi, cityName = currentSelectedCity) {
    const banner = document.getElementById('health-active-banner');
    const badge = document.getElementById('health-banner-badge');
    const cityElem = document.getElementById('health-banner-city');
    const textElem = document.getElementById('health-banner-text');

    // Remove active highlight from all 6 advisory cards first
    const cards = document.querySelectorAll('.health-cards-grid .health-card');
    cards.forEach(card => card.classList.remove('is-active-advisory-card'));

    if (!usAqi || usAqi.value === null || usAqi.value === undefined) {
        if (banner) {
            banner.style.display = 'block';
            banner.style.borderLeftColor = '#94a3b8';
        }
        if (badge) {
            badge.textContent = 'Status: Live Data Unavailable';
            badge.className = 'health-banner-badge status-unavailable';
        }
        if (cityElem) cityElem.textContent = cityName;
        if (textElem) textElem.textContent = `Air quality telemetry is currently unavailable for ${cityName}. Sensitive individuals should monitor local guidance.`;
        return;
    }

    const val = Math.round(Number(usAqi.value));
    let cardId = 'advisory-card-good';
    let categoryName = usAqi.category || 'Good';
    let bannerColor = '#10b981';
    let badgeClass = 'status-good';
    let advisoryText = '';

    if (val <= 50) {
        cardId = 'advisory-card-good';
        categoryName = 'Good';
        bannerColor = '#10b981';
        badgeClass = 'status-good';
        advisoryText = `Air quality in ${cityName} is satisfactory and poses little or no risk. Safe for all outdoor activities, open window ventilation, running, and family recreation.`;
    } else if (val <= 100) {
        cardId = 'advisory-card-moderate';
        categoryName = 'Moderate';
        bannerColor = '#eab308';
        badgeClass = 'status-moderate';
        advisoryText = `Air quality in ${cityName} is acceptable. Unusually sensitive individuals with pre-existing respiratory sensitivities should monitor symptoms and consider reducing prolonged heavy outdoor exertion.`;
    } else if (val <= 150) {
        cardId = 'advisory-card-unhealthy-sensitive';
        categoryName = 'Unhealthy for Sensitive Groups';
        bannerColor = '#f97316';
        badgeClass = 'status-poor';
        advisoryText = `Active Advisory for ${cityName}: Members of sensitive groups (children, senior citizens, and people with respiratory conditions like asthma or COPD) should limit prolonged or heavy outdoor exertion.`;
    } else if (val <= 200) {
        cardId = 'advisory-card-unhealthy';
        categoryName = 'Unhealthy';
        bannerColor = '#ef4444';
        badgeClass = 'status-very-poor';
        advisoryText = `Active Advisory for ${cityName}: Everyone may begin to experience health effects; members of sensitive groups may experience more serious effects. Avoid prolonged outdoor exertion and consider wearing an N95 mask outdoors.`;
    } else if (val <= 300) {
        cardId = 'advisory-card-very-unhealthy';
        categoryName = 'Very Unhealthy';
        bannerColor = '#8b5cf6';
        badgeClass = 'status-very-poor';
        advisoryText = `Health Alert for ${cityName}: Risk of health effects is increased for everyone. Avoid prolonged outdoor exertion, keep windows shut, and run HEPA air purifiers indoors.`;
    } else {
        cardId = 'advisory-card-hazardous';
        categoryName = 'Hazardous';
        bannerColor = '#881337';
        badgeClass = 'status-very-poor';
        advisoryText = `Emergency Health Warning for ${cityName}: Emergency conditions; everyone is more likely to be affected. Avoid all outdoor physical activity, remain indoors with windows sealed, and operate HEPA air purifiers.`;
    }

    // Highlight the active card
    const targetCard = document.getElementById(cardId);
    if (targetCard) {
        targetCard.classList.add('is-active-advisory-card');
    }

    // Update active banner
    if (banner) {
        banner.style.display = 'block';
        banner.style.borderLeftColor = bannerColor;
    }
    if (badge) {
        badge.textContent = `Current Condition: ${categoryName} (US AQI ${val})`;
        badge.className = `health-banner-badge ${badgeClass}`;
    }
    if (cityElem) {
        cityElem.textContent = cityName;
    }
    if (textElem) {
        textElem.textContent = advisoryText;
    }
}

/**
 * Fetches real air quality data from the FastAPI backend /air-quality endpoint
 * for the currently selected city coordinates and updates the Air Quality section.
 */
async function loadLiveAirQualityForCurrentCity() {
    if (!currentCityCoords || currentCityCoords.latitude === undefined || currentCityCoords.longitude === undefined) {
        return;
    }
    try {
        const airData = await fetchCityAirQuality(currentCityCoords.latitude, currentCityCoords.longitude);
        if (airData && airData.aqi_standards) {
            renderLivePollutantsData(airData, currentSelectedCity);
        } else {
            setPollutantsUnavailable();
        }
    } catch (err) {
        console.warn('Air quality fetch failed:', err);
        setPollutantsUnavailable();
    }
}

/**
 * Loads real-time telemetry for a chosen city using /weather and /air-quality endpoints.
 */
async function loadLiveCityData(city) {
    const heroInput = document.getElementById('hero-search-input');
    const heroFeedback = document.getElementById('hero-search-feedback');
    const suggestionsContainer = document.getElementById('hero-city-suggestions');
    const dashboardCityDisplay = document.getElementById('dashboard-city-display');
    const weatherCityDisplay = document.getElementById('weather-city-display');
    const dashboardBanner = document.getElementById('dashboard-location-banner');
    const dashboardSection = document.getElementById('dashboard');

    if (suggestionsContainer) {
        suggestionsContainer.style.display = 'none';
    }

    const cityFullName = city.country ? `${city.name}, ${city.country}` : city.name;
    currentSelectedCity = cityFullName;
    currentCityCoords = {
        name: city.name,
        country: city.country || '',
        latitude: city.latitude,
        longitude: city.longitude
    };

    if (heroInput) {
        heroInput.value = cityFullName;
    }
    const mapInput = document.getElementById('map-search-input');
    if (mapInput) {
        mapInput.value = cityFullName;
    }

    if (dashboardCityDisplay) {
        dashboardCityDisplay.textContent = cityFullName;
    }
    if (weatherCityDisplay) {
        weatherCityDisplay.textContent = `${cityFullName} (Live Open-Meteo)`;
    }
    const weatherInput = document.getElementById('weather-search-input');
    if (weatherInput) {
        weatherInput.value = cityFullName;
    }
    const weatherFeedback = document.getElementById('weather-search-feedback');
    if (weatherFeedback) {
        weatherFeedback.className = 'search-feedback visible is-success';
        weatherFeedback.innerHTML = `
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
            <div>
                Current Conditions – Open-Meteo telemetry active for <strong>${escapeHtml(cityFullName)}</strong> (Lat: ${city.latitude.toFixed(2)}°, Lon: ${city.longitude.toFixed(2)}°).
                <span class="live-tag" style="margin-left: 0.5rem;"><span class="live-dot"></span> LIVE DATA – OPEN-METEO</span>
            </div>
        `;
    }

    // Visual pulse on banner
    if (dashboardBanner) {
        dashboardBanner.classList.remove('banner-pulse');
        void dashboardBanner.offsetWidth;
        dashboardBanner.classList.add('banner-pulse');
    }

    // Set loading indicator in feedback & status badges
    updateDataStatusBadges('loading');

    if (heroFeedback) {
        heroFeedback.className = 'search-feedback visible is-success';
        heroFeedback.innerHTML = `
            <div class="search-loading-row">
                <span class="loading-spinner"></span>
                <span>Connecting to Open-Meteo APIs for <strong>${escapeHtml(cityFullName)}</strong>...</span>
            </div>
        `;
    }

    // Set loading placeholders on dashboard cards
    const aqiValElem = document.getElementById('dashboard-aqi-value');
    const tempValElem = document.getElementById('dashboard-temp-value');
    const humidityValElem = document.getElementById('dashboard-humidity-value');
    const windValElem = document.getElementById('dashboard-wind-value');

    if (aqiValElem) aqiValElem.textContent = '...';
    if (tempValElem) tempValElem.textContent = '...';
    if (humidityValElem) humidityValElem.textContent = '...';
    if (windValElem) windValElem.textContent = '...';

    try {
        // Parallel requests to /weather and /air-quality
        const [weatherRes, airRes] = await Promise.allSettled([
            fetchCityWeather(city.latitude, city.longitude),
            fetchCityAirQuality(city.latitude, city.longitude)
        ]);

        let weatherData = weatherRes.status === 'fulfilled' ? weatherRes.value : null;
        let airData = airRes.status === 'fulfilled' ? airRes.value : null;

        // Both API requests failed
        if (!weatherData && !airData) {
            const errorMsg = weatherRes.reason ? weatherRes.reason.message : (airRes.reason ? airRes.reason.message : 'Failed to fetch environmental data');
            updateDataStatusBadges('error', { label: 'DATA UNAVAILABLE – API ERROR', detail: errorMsg });
            setWeatherSectionError(errorMsg, loadLiveWeatherForCurrentCity);
            setPollutantsUnavailable();

            if (aqiValElem) aqiValElem.textContent = 'N/A';
            const aqiBadgeElem = document.getElementById('dashboard-aqi-badge');
            if (aqiBadgeElem) {
                aqiBadgeElem.textContent = 'Unavailable';
                aqiBadgeElem.className = 'status-badge status-very-poor';
            }
            const aqiChip = document.getElementById('dashboard-card-aqi-tag');
            if (aqiChip) aqiChip.innerHTML = `<span class="unavailable-chip">Air Quality Unavailable</span>`;
            const rangeTextElem = document.getElementById('dashboard-aqi-range-text');
            if (rangeTextElem) rangeTextElem.textContent = 'Air quality data currently unavailable from Open-Meteo for this location.';

            if (tempValElem) tempValElem.textContent = 'N/A';
            const tempFeelsElem = document.getElementById('dashboard-temp-feels');
            if (tempFeelsElem) tempFeelsElem.textContent = 'Data unavailable';
            const tempMetaElem = document.getElementById('dashboard-temp-meta');
            if (tempMetaElem) tempMetaElem.textContent = 'Weather data currently unavailable from Open-Meteo';
            const tempChip = document.getElementById('dashboard-card-temp-tag');
            if (tempChip) tempChip.innerHTML = `<span class="unavailable-chip">Weather Unavailable</span>`;

            if (humidityValElem) humidityValElem.textContent = 'N/A';
            const humChip = document.getElementById('dashboard-card-humidity-tag');
            if (humChip) humChip.innerHTML = `<span class="unavailable-chip">Unavailable</span>`;

            if (windValElem) windValElem.innerHTML = 'N/A';
            const windChip = document.getElementById('dashboard-card-wind-tag');
            if (windChip) windChip.innerHTML = `<span class="unavailable-chip">Unavailable</span>`;

            if (heroFeedback) {
                heroFeedback.className = 'search-feedback visible is-error';
                heroFeedback.innerHTML = `
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <div><strong>Data Retrieval Failed:</strong> ${escapeHtml(errorMsg)}</div>
                `;
            }
            return;
        }

        // Handle partial failure states
        if (!weatherData && airData) {
            updateDataStatusBadges('partial-air', { label: 'PARTIAL DATA – WEATHER UNAVAILABLE' });
            setWeatherSectionError(weatherRes.reason ? weatherRes.reason.message : 'Weather data unavailable from Open-Meteo.', loadLiveWeatherForCurrentCity);
            if (tempValElem) tempValElem.textContent = 'N/A';
            const tempFeelsElem = document.getElementById('dashboard-temp-feels');
            if (tempFeelsElem) tempFeelsElem.textContent = 'Weather data unavailable';
            const tempMetaElem = document.getElementById('dashboard-temp-meta');
            if (tempMetaElem) tempMetaElem.textContent = 'Weather data currently unavailable from Open-Meteo';
            const tempChip = document.getElementById('dashboard-card-temp-tag');
            if (tempChip) tempChip.innerHTML = `<span class="unavailable-chip">Weather Unavailable</span>`;
            const humChip = document.getElementById('dashboard-card-humidity-tag');
            if (humChip) humChip.innerHTML = `<span class="unavailable-chip">Unavailable</span>`;
            const windChip = document.getElementById('dashboard-card-wind-tag');
            if (windChip) windChip.innerHTML = `<span class="unavailable-chip">Unavailable</span>`;
        } else if (weatherData && !airData) {
            updateDataStatusBadges('partial-weather', { label: 'PARTIAL DATA – AIR QUALITY UNAVAILABLE' });
            if (aqiValElem) aqiValElem.textContent = 'N/A';
            const aqiBadgeElem = document.getElementById('dashboard-aqi-badge');
            if (aqiBadgeElem) {
                aqiBadgeElem.textContent = 'Unavailable';
                aqiBadgeElem.className = 'status-badge status-very-poor';
            }
            const aqiChip = document.getElementById('dashboard-card-aqi-tag');
            if (aqiChip) aqiChip.innerHTML = `<span class="unavailable-chip">Air Quality Unavailable</span>`;
            const rangeTextElem = document.getElementById('dashboard-aqi-range-text');
            if (rangeTextElem) rangeTextElem.textContent = 'Air quality data currently unavailable from Open-Meteo for this location.';
        } else {
            // BOTH SUCCEEDED: Dynamically switch badges to LIVE DATA – OPEN-METEO
            updateDataStatusBadges('live');
        }

        // 1. Process Weather Data
        if (weatherData && weatherData.weather) {
            const w = weatherData.weather;
            const temp = w.temperature !== null ? Math.round(w.temperature * 10) / 10 : '--';
            const feelsLike = w.apparent_temperature !== null ? Math.round(w.apparent_temperature * 10) / 10 : temp;
            const humidity = w.relative_humidity !== null ? Math.round(w.relative_humidity) : '--';
            const wind = w.wind_speed !== null ? Math.round(w.wind_speed * 10) / 10 : '--';
            const condition = w.weather_condition || 'Normal';
            const timestampStr = weatherData.timestamp ? weatherData.timestamp.replace('T', ' ') : 'Live';

            if (tempValElem) tempValElem.textContent = `${temp}°C`;
            const tempFeelsElem = document.getElementById('dashboard-temp-feels');
            if (tempFeelsElem) tempFeelsElem.textContent = `Feels like ${feelsLike}°C`;
            const tempMetaElem = document.getElementById('dashboard-temp-meta');
            if (tempMetaElem) tempMetaElem.textContent = `${condition} • Current Conditions – Open-Meteo`;

            if (humidityValElem) humidityValElem.textContent = `${humidity}%`;
            const humidityDescElem = document.getElementById('dashboard-humidity-desc');
            if (humidityDescElem) humidityDescElem.textContent = getLiveHumidityDesc(humidity);

            if (windValElem) windValElem.innerHTML = `${wind} <span class="metric-unit">${w.wind_speed_unit || 'km/h'}</span>`;
            const windDescElem = document.getElementById('dashboard-wind-desc');
            if (windDescElem) windDescElem.textContent = getLiveWindDesc(wind);
            const windMetaElem = document.getElementById('dashboard-wind-meta');
            if (windMetaElem) windMetaElem.textContent = `Current Conditions – Open-Meteo: ${timestampStr} (${weatherData.timezone_abbreviation || 'Local'})`;

            // Update dashboard card chips to Live
            const tempChip = document.getElementById('dashboard-card-temp-tag');
            if (tempChip) tempChip.innerHTML = `<span class="live-chip"><span class="live-dot-sm"></span> Live Weather</span>`;
            const humChip = document.getElementById('dashboard-card-humidity-tag');
            if (humChip) humChip.innerHTML = `<span class="live-chip"><span class="live-dot-sm"></span> Live Weather</span>`;
            const windChip = document.getElementById('dashboard-card-wind-tag');
            if (windChip) windChip.innerHTML = `<span class="live-chip"><span class="live-dot-sm"></span> Live Weather</span>`;

            // Full render of Weather Section with real Open-Meteo parameters
            renderLiveWeatherData(w, cityFullName, city);
        }

        // 2. Process Air Quality Data
        if (airData && airData.aqi_standards) {
            const usAqi = airData.aqi_standards.us_aqi || {};
            const euAqi = airData.aqi_standards.european_aqi || {};
            const pollutants = airData.pollutants || {};

            const usVal = usAqi.value !== null && usAqi.value !== undefined ? Math.round(usAqi.value) : null;
            const euVal = euAqi.value !== null && euAqi.value !== undefined ? Math.round(euAqi.value) : null;

            const primaryVal = usVal !== null ? usVal : (euVal !== null ? euVal : 42);
            const primaryCat = usAqi.category || euAqi.category || 'Good';
            const theme = getAQICategoryTheme(primaryCat, primaryVal);

            // Update AQI Card Value & Badge
            if (aqiValElem) aqiValElem.textContent = primaryVal;
            const aqiBadgeElem = document.getElementById('dashboard-aqi-badge');
            if (aqiBadgeElem) {
                aqiBadgeElem.textContent = `${primaryCat} (US EPA)`;
                aqiBadgeElem.className = `status-badge ${theme.badgeClass}`;
            }

            // Distinguish US AQI vs European AQI explicitly
            const rangeTextElem = document.getElementById('dashboard-aqi-range-text');
            if (rangeTextElem) {
                rangeTextElem.textContent = `US EPA Standard: ${usVal !== null ? usVal : 'N/A'} (${usAqi.category || 'N/A'}, Scale 0–500) • European EAQI: ${euVal !== null ? euVal : 'N/A'} (${euAqi.category || 'N/A'}, Scale 0–100+)`;
            }

            // Update Dual Standards Row
            const standardsRow = document.getElementById('dashboard-aqi-standards-row');
            const valUsElem = document.getElementById('val-us-aqi');
            const valEuElem = document.getElementById('val-eu-aqi');

            if (standardsRow) standardsRow.style.display = 'flex';
            if (valUsElem) valUsElem.textContent = usVal !== null ? `${usVal} • ${usAqi.category || ''}` : 'Data Not Available';
            if (valEuElem) valEuElem.textContent = euVal !== null ? `${euVal} • ${euAqi.category || ''}` : 'Data Not Available';

            // Update Card Border & Icon
            const aqiCardElem = document.getElementById('dashboard-aqi-card');
            if (aqiCardElem) aqiCardElem.style.borderTopColor = theme.colorHex;
            const aqiIconElem = document.getElementById('dashboard-aqi-icon');
            if (aqiIconElem) {
                aqiIconElem.style.backgroundColor = theme.bgLightHex;
                aqiIconElem.style.color = theme.colorHex;
            }

            // Update Pollutant Meta with real pollutant readings
            const aqiMetaElem = document.getElementById('dashboard-aqi-meta');
            if (aqiMetaElem) {
                const pm25 = pollutants.pm2_5 ? pollutants.pm2_5.value : 'N/A';
                const pm10 = pollutants.pm10 ? pollutants.pm10.value : 'N/A';
                const no2 = pollutants.nitrogen_dioxide ? pollutants.nitrogen_dioxide.value : null;
                const o3 = pollutants.ozone ? pollutants.ozone.value : null;
                let metaParts = [`PM2.5: ${pm25} µg/m³`, `PM10: ${pm10} µg/m³`];
                if (no2 !== null) metaParts.push(`NO2: ${no2} µg/m³`);
                if (o3 !== null) metaParts.push(`O3: ${o3} µg/m³`);
                aqiMetaElem.textContent = metaParts.join(' • ');
            }

            // Mini scale bar segment
            const miniSegments = document.querySelectorAll('.card-aqi-mini-scale .mini-seg');
            miniSegments.forEach(seg => {
                if (seg.getAttribute('data-cat') === theme.key) {
                    seg.classList.add('active');
                } else {
                    seg.classList.remove('active');
                }
            });

            // Card health advice
            const cardHealthAdvisory = document.getElementById('dashboard-aqi-card-advisory');
            if (cardHealthAdvisory) cardHealthAdvisory.textContent = theme.shortAdvice;
            const cardHealthBox = document.getElementById('dashboard-aqi-card-health');
            if (cardHealthBox) cardHealthBox.style.borderLeftColor = theme.colorHex;

            // Health Callout
            const healthCallout = document.getElementById('dashboard-health-callout');
            const healthCalloutIcon = document.getElementById('dashboard-health-callout-icon');
            const healthCalloutBadge = document.getElementById('dashboard-health-callout-badge');
            const healthCalloutText = document.getElementById('dashboard-health-callout-text');

            if (healthCallout) healthCallout.style.borderLeftColor = theme.colorHex;
            if (healthCalloutIcon) {
                healthCalloutIcon.style.backgroundColor = theme.bgLightHex;
                healthCalloutIcon.style.color = theme.colorHex;
            }
            if (healthCalloutBadge) {
                healthCalloutBadge.textContent = `${primaryCat} (US AQI ${primaryVal})`;
                healthCalloutBadge.className = `status-badge ${theme.badgeClass}`;
            }
            if (healthCalloutText) {
                healthCalloutText.textContent = theme.fullAdvice;
            }

            // Update card chip to Live
            const aqiChip = document.getElementById('dashboard-card-aqi-tag');
            if (aqiChip) aqiChip.innerHTML = `<span class="live-chip"><span class="live-dot-sm"></span> Live Air Quality</span>`;

            // Render live pollutants and health recommendations in Understand Your Air Quality
            renderLivePollutantsData(airData, cityFullName);
        } else {
            setPollutantsUnavailable();
        }

        // Cache active live environmental telemetry for AI Chat and Family Air Safety Advisor
        activeLiveTelemetry = {
            city: city.name,
            country: city.country || null,
            latitude: city.latitude,
            longitude: city.longitude,
            us_aqi: airData && airData.aqi_standards && airData.aqi_standards.us_aqi ? airData.aqi_standards.us_aqi.value : null,
            us_aqi_category: airData && airData.aqi_standards && airData.aqi_standards.us_aqi ? airData.aqi_standards.us_aqi.category : null,
            european_aqi: airData && airData.aqi_standards && airData.aqi_standards.european_aqi ? airData.aqi_standards.european_aqi.value : null,
            european_aqi_category: airData && airData.aqi_standards && airData.aqi_standards.european_aqi ? airData.aqi_standards.european_aqi.category : null,
            pm2_5: airData && airData.pollutants && airData.pollutants.pm2_5 ? airData.pollutants.pm2_5.value : null,
            pm10: airData && airData.pollutants && airData.pollutants.pm10 ? airData.pollutants.pm10.value : null,
            nitrogen_dioxide: airData && airData.pollutants && airData.pollutants.nitrogen_dioxide ? airData.pollutants.nitrogen_dioxide.value : null,
            ozone: airData && airData.pollutants && airData.pollutants.ozone ? airData.pollutants.ozone.value : null,
            temperature: weatherData && weatherData.weather ? weatherData.weather.temperature : null,
            temperature_unit: weatherData && weatherData.weather ? (weatherData.weather.temperature_unit || '°C') : '°C',
            apparent_temperature: weatherData && weatherData.weather ? weatherData.weather.apparent_temperature : null,
            relative_humidity: weatherData && weatherData.weather ? weatherData.weather.relative_humidity : null,
            wind_speed: weatherData && weatherData.weather ? weatherData.weather.wind_speed : null,
            wind_speed_unit: weatherData && weatherData.weather ? (weatherData.weather.wind_speed_unit || 'km/h') : 'km/h',
            weather_condition: weatherData && weatherData.weather ? weatherData.weather.weather_condition : null,
            modelled_source: 'Open-Meteo Modelled Environmental Telemetry (Not Ground Sensor)'
        };

        // Center Leaflet map on coordinates if active
        if (typeof leafletMapInstance !== 'undefined' && leafletMapInstance) {
            try {
                leafletMapInstance.setView([city.latitude, city.longitude], 10);
            } catch (_) {}
        }

        // Final Success Feedback & Smooth Scroll
        if (heroFeedback) {
            heroFeedback.className = 'search-feedback visible is-success';
            heroFeedback.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <div>
                    Current Conditions – Open-Meteo telemetry active for <strong>${escapeHtml(cityFullName)}</strong> (Lat: ${city.latitude.toFixed(2)}°, Lon: ${city.longitude.toFixed(2)}°).
                    <span class="live-tag" style="margin-left: 0.5rem;"><span class="live-dot"></span> LIVE DATA – OPEN-METEO</span>
                </div>
            `;
        }

        if (dashboardSection) {
            setTimeout(() => {
                scrollToTargetElement(dashboardSection);
            }, 180);
        }

    } catch (err) {
        updateDataStatusBadges('error', { label: 'DATA UNAVAILABLE – API ERROR', detail: err.message });
        if (heroFeedback) {
            heroFeedback.className = 'search-feedback visible is-error';
            heroFeedback.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <div><strong>Error loading live data:</strong> ${escapeHtml(err.message || 'Unknown network error.')}</div>
            `;
        }
    }
}

/**
 * Initializes Location Search listeners for Hero search and Pollution Map search.
 */
function initLocationSearch() {
    const heroForm = document.getElementById('hero-search-form');
    const heroInput = document.getElementById('hero-search-input');
    const heroFeedback = document.getElementById('hero-search-feedback');
    const suggestionsContainer = document.getElementById('hero-city-suggestions');

    const mapForm = document.getElementById('map-search-form');
    const mapInput = document.getElementById('map-search-input');
    const mapFeedback = document.getElementById('map-search-feedback');

    const dashboardCityDisplay = document.getElementById('dashboard-city-display');
    const weatherCityDisplay = document.getElementById('weather-city-display');
    const dashboardBanner = document.getElementById('dashboard-location-banner');

    function formatCityName(inputStr) {
        const trimmed = inputStr.trim();
        if (trimmed.length <= 4 && trimmed === trimmed.toUpperCase()) {
            return trimmed;
        }

        return trimmed
            .toLowerCase()
            .split(' ')
            .map(word => {
                if (!word) return '';
                return word
                    .split('-')
                    .map(sub => sub.charAt(0).toUpperCase() + sub.slice(1))
                    .join('-');
            })
            .join(' ');
    }

    function validateInput(rawInput, searchContext) {
        const trimmed = rawInput ? rawInput.trim() : '';

        if (!trimmed) {
            const contextMsg = searchContext === 'hero'
                ? 'Please enter a city or location name to check air quality.'
                : (searchContext === 'weather' ? 'Please enter a city or location name to check live weather.' : 'Please enter a city or location name to find on the map.');
            return {
                isValid: false,
                message: contextMsg
            };
        }

        if (trimmed.length < 2) {
            return {
                isValid: false,
                message: 'Please enter a valid location name (at least 2 characters).'
            };
        }

        const hasLetter = /[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/.test(trimmed);
        if (!hasLetter) {
            return {
                isValid: false,
                message: 'Please enter a recognizable location name containing letters.'
            };
        }

        return {
            isValid: true,
            formattedCity: formatCityName(trimmed)
        };
    }

    function showFeedback(container, type, messageHtml) {
        if (!container) return;

        container.className = `search-feedback visible ${type === 'error' ? 'is-error' : 'is-success'}`;
        
        const iconSvg = type === 'error'
            ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                 <circle cx="12" cy="12" r="10"/>
                 <line x1="12" y1="8" x2="12" y2="12"/>
                 <line x1="12" y1="16" x2="12.01" y2="16"/>
               </svg>`
            : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                 <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                 <polyline points="22 4 12 14.01 9 11.01"/>
               </svg>`;

        container.innerHTML = `
            ${iconSvg}
            <div>${messageHtml}</div>
        `;
    }

    function clearFeedback(container, formElement) {
        if (container) {
            container.className = 'search-feedback';
            container.innerHTML = '';
        }
        if (formElement) {
            formElement.classList.remove('input-has-error');
        }
    }

    /**
     * Updates the active city across Dashboard and Weather sections (demo fallback).
     */
    function updateSelectedCity(cityName, source) {
        currentSelectedCity = cityName;
        updateDataStatusBadges('demo');

        if (dashboardCityDisplay) {
            dashboardCityDisplay.textContent = cityName;
        }
        if (weatherCityDisplay) {
            weatherCityDisplay.textContent = `${cityName} (Demo Location)`;
        }

        if (heroInput && source !== 'hero') {
            heroInput.value = cityName;
        }
        if (mapInput && source !== 'map') {
            mapInput.value = cityName;
        }

        if (dashboardBanner) {
            dashboardBanner.classList.remove('banner-pulse');
            void dashboardBanner.offsetWidth;
            dashboardBanner.classList.add('banner-pulse');
        }

        const lower = cityName.toLowerCase();
        let targetCondition = currentActiveCondition;

        if (lower.includes('botanical') || lower.includes('park')) {
            updateDashboardAQI(32, { pm25: '7.8', pm10: '14.5' });
            targetCondition = 'sunny';
        } else if (lower.includes('central') && (lower.includes('station') || lower.includes('metro'))) {
            updateDashboardAQI(128, { pm25: '52.0', pm10: '98.5' });
            targetCondition = 'sunny';
        } else if (lower.includes('highway') || lower.includes('express')) {
            updateDashboardAQI(224, { pm25: '124.0', pm10: '210.0' });
            targetCondition = 'cloudy';
        } else if (lower.includes('industrial') || lower.includes('corridor')) {
            updateDashboardAQI(342, { pm25: '252.0', pm10: '375.0' });
            targetCondition = 'cloudy';
        } else if (lower.includes('london') || lower.includes('seattle')) {
            targetCondition = 'rainy';
        }

        updateWeatherDashboard(targetCondition, cityName);
    }

    window.appUpdateSelectedCity = updateSelectedCity;

    // Event Handler: Home Hero Location Search Form
    if (heroForm && heroInput) {
        heroInput.addEventListener('input', () => {
            if (heroForm.classList.contains('input-has-error')) {
                heroForm.classList.remove('input-has-error');
                if (heroFeedback) {
                    heroFeedback.className = 'search-feedback';
                    heroFeedback.innerHTML = '';
                }
            }
            if (suggestionsContainer) {
                suggestionsContainer.style.display = 'none';
            }
        });

        heroForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const validation = validateInput(heroInput.value, 'hero');

            if (!validation.isValid) {
                heroForm.classList.add('input-has-error');
                showFeedback(heroFeedback, 'error', validation.message);
                heroInput.focus();
                return;
            }

            clearFeedback(heroFeedback, heroForm);
            const chosenCity = validation.formattedCity;

            // Show searching spinner
            if (heroFeedback) {
                heroFeedback.className = 'search-feedback visible is-success';
                heroFeedback.innerHTML = `
                    <div class="search-loading-row">
                        <span class="loading-spinner"></span>
                        <span>Searching worldwide locations for "<strong>${escapeHtml(chosenCity)}</strong>"...</span>
                    </div>
                `;
            }

            // Call FastAPI backend /geocode endpoint
            try {
                const data = await fetchCityGeocode(chosenCity);
                const results = data.results || [];

                if (results.length === 0) {
                    displayCitySearchResults([], chosenCity, 'hero');
                    return;
                }

                if (results.length === 1) {
                    // Direct match: automatically load live data
                    loadLiveCityData(results[0]);
                } else {
                    // Multiple matches: show interactive selection list
                    displayCitySearchResults(results, chosenCity, 'hero');
                }
            } catch (err) {
                showFeedback(
                    heroFeedback,
                    'error',
                    `<strong>Search Error:</strong> ${escapeHtml(err.message || 'Failed to search cities.')}`
                );
            }
        });
    }

    // Event Handler: Pollution Map Location Search Form
    if (mapForm && mapInput) {
        mapInput.addEventListener('input', () => {
            if (mapForm.classList.contains('input-has-error')) {
                mapForm.classList.remove('input-has-error');
                if (mapFeedback) {
                    mapFeedback.className = 'search-feedback';
                    mapFeedback.innerHTML = '';
                }
            }
        });

        mapForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const validation = validateInput(mapInput.value, 'map');

            if (!validation.isValid) {
                mapForm.classList.add('input-has-error');
                showFeedback(mapFeedback, 'error', validation.message);
                mapInput.focus();
                return;
            }

            clearFeedback(mapFeedback, mapForm);
            const queryCity = validation.formattedCity;

            // Check if city matches any demo map station first
            const matchedStation = findMapStationMatch(queryCity);
            if (matchedStation) {
                focusMapOnStation(matchedStation);
                updateSelectedCity(matchedStation.name, 'map');
                updateDashboardAQI(matchedStation.aqi, { pm25: matchedStation.pm25, pm10: matchedStation.pm10 });
                updateWeatherDashboard(matchedStation.weather, matchedStation.name);

                const successMsg = `
                    Map focused on <strong>${matchedStation.name}</strong> (${matchedStation.category} • Demo AQI ${matchedStation.aqi}).
                    <span class="feedback-demo-tag">Demo Station</span>
                `;
                showFeedback(mapFeedback, 'success', successMsg);
                return;
            }

            // Otherwise search via backend geocoding
            if (mapFeedback) {
                mapFeedback.className = 'search-feedback visible is-success';
                mapFeedback.innerHTML = `
                    <div class="search-loading-row">
                        <span class="loading-spinner"></span>
                        <span>Searching location for "<strong>${escapeHtml(queryCity)}</strong>"...</span>
                    </div>
                `;
            }

            try {
                const data = await fetchCityGeocode(queryCity);
                const results = data.results || [];
                if (results.length === 0) {
                    mapForm.classList.add('input-has-error');
                    showFeedback(mapFeedback, 'error', `Location "<strong>${escapeHtml(queryCity)}</strong>" not found.`);
                    mapInput.focus();
                    return;
                }

                const city = results[0];
                if (typeof leafletMapInstance !== 'undefined' && leafletMapInstance) {
                    leafletMapInstance.setView([city.latitude, city.longitude], 10);
                }
                loadLiveCityData(city);
                showFeedback(mapFeedback, 'success', `Map focused on <strong>${escapeHtml(city.name)}, ${escapeHtml(city.country)}</strong>.`);
            } catch (err) {
                mapForm.classList.add('input-has-error');
                showFeedback(mapFeedback, 'error', escapeHtml(err.message));
            }
        });
    }

    // Event Handler: Weather Section Location Search Form
    const weatherForm = document.getElementById('weather-search-form');
    const weatherInput = document.getElementById('weather-search-input');
    const weatherFeedback = document.getElementById('weather-search-feedback');
    const weatherSuggestions = document.getElementById('weather-city-suggestions');

    if (weatherForm && weatherInput) {
        weatherInput.addEventListener('input', () => {
            if (weatherForm.classList.contains('input-has-error')) {
                weatherForm.classList.remove('input-has-error');
                if (weatherFeedback) {
                    weatherFeedback.className = 'search-feedback';
                    weatherFeedback.innerHTML = '';
                }
            }
            if (weatherSuggestions) {
                weatherSuggestions.style.display = 'none';
            }
        });

        weatherForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const validation = validateInput(weatherInput.value, 'weather');

            if (!validation.isValid) {
                weatherForm.classList.add('input-has-error');
                showFeedback(weatherFeedback, 'error', validation.message);
                weatherInput.focus();
                return;
            }

            clearFeedback(weatherFeedback, weatherForm);
            const chosenCity = validation.formattedCity;

            // Show searching spinner
            if (weatherFeedback) {
                weatherFeedback.className = 'search-feedback visible is-success';
                weatherFeedback.innerHTML = `
                    <div class="search-loading-row">
                        <span class="loading-spinner"></span>
                        <span>Searching worldwide locations for "<strong>${escapeHtml(chosenCity)}</strong>"...</span>
                    </div>
                `;
            }

            // Call FastAPI backend /geocode endpoint
            try {
                const data = await fetchCityGeocode(chosenCity);
                const results = data.results || [];

                if (results.length === 0) {
                    displayCitySearchResults([], chosenCity, 'weather');
                    return;
                }

                if (results.length === 1) {
                    // Direct match: automatically load live weather
                    loadLiveWeatherForCity(results[0]);
                } else {
                    // Multiple matches: show interactive selection list
                    displayCitySearchResults(results, chosenCity, 'weather');
                }
            } catch (err) {
                showFeedback(
                    weatherFeedback,
                    'error',
                    `<strong>Search Error:</strong> ${escapeHtml(err.message || 'Failed to search cities.')}`
                );
            }
        });
    }
}

/**
 * ==========================================================================
 * AQI Calculation & Dynamic Dashboard Interactivity
 * ==========================================================================
 */
function getAQICategory(aqi) {
    const val = Number(aqi);
    for (const cat of AQI_STANDARDS) {
        if (val >= cat.min && val <= cat.max) {
            return cat;
        }
    }
    return AQI_STANDARDS[AQI_STANDARDS.length - 1];
}

/**
 * Updates the AQI Dashboard interactive display with a given AQI value.
 */
function updateDashboardAQI(aqiValue, options = {}) {
    const aqi = Math.round(Number(aqiValue));
    currentDemoAQI = aqi;

    const category = getAQICategory(aqi);

    // 1. Update Card 1: Value & Status Badge
    const aqiValueElem = document.getElementById('dashboard-aqi-value');
    const aqiBadgeElem = document.getElementById('dashboard-aqi-badge');
    const aqiRangeTextElem = document.getElementById('dashboard-aqi-range-text');
    const aqiCardElem = document.getElementById('dashboard-aqi-card');
    const aqiIconElem = document.getElementById('dashboard-aqi-icon');

    if (aqiValueElem) {
        aqiValueElem.textContent = aqi;
    }

    if (aqiBadgeElem) {
        aqiBadgeElem.textContent = category.name;
        aqiBadgeElem.className = `status-badge ${category.badgeClass}`;
    }

    if (aqiRangeTextElem) {
        aqiRangeTextElem.textContent = category.rangeText;
    }

    // 2. Update Card Accent Border & Icon Theme
    if (aqiCardElem) {
        aqiCardElem.style.borderTopColor = category.colorHex;
    }

    if (aqiIconElem) {
        aqiIconElem.style.backgroundColor = category.bgLightHex;
        aqiIconElem.style.color = category.colorHex;
    }

    // 3. Highlight the Active Segment on the Card's Mini Scale Bar
    const miniSegments = document.querySelectorAll('.card-aqi-mini-scale .mini-seg');
    miniSegments.forEach(seg => {
        if (seg.getAttribute('data-cat') === category.key) {
            seg.classList.add('active');
        } else {
            seg.classList.remove('active');
        }
    });

    // 4. Update Card Health Recommendation Snippet
    const cardHealthBox = document.getElementById('dashboard-aqi-card-health');
    const cardHealthAdvisory = document.getElementById('dashboard-aqi-card-advisory');

    if (cardHealthBox) {
        cardHealthBox.style.borderLeftColor = category.colorHex;
        const tipIcon = cardHealthBox.querySelector('.tip-icon');
        if (tipIcon) {
            tipIcon.style.color = category.colorHex;
        }
    }

    if (cardHealthAdvisory) {
        cardHealthAdvisory.textContent = category.shortAdvice;
    }

    // 5. Update PM2.5 and PM10 Pollutant Readings on the Card
    const aqiMetaElem = document.getElementById('dashboard-aqi-meta');
    if (aqiMetaElem) {
        const pm25 = options.pm25 || category.defaultPM25;
        const pm10 = options.pm10 || category.defaultPM10;
        aqiMetaElem.textContent = `PM2.5: ${pm25} µg/m³ • PM10: ${pm10} µg/m³`;
    }

    // 6. Highlight the Matching Category Card in the Visual Scale Panel
    const scaleCards = document.querySelectorAll('.dashboard-scale-card');
    scaleCards.forEach(card => {
        if (card.getAttribute('data-category') === category.key) {
            card.classList.add('is-active-category');
            card.setAttribute('aria-pressed', 'true');
        } else {
            card.classList.remove('is-active-category');
            card.setAttribute('aria-pressed', 'false');
        }
    });

    // 7. Update the Detailed Health Recommendation Callout
    const healthCallout = document.getElementById('dashboard-health-callout');
    const healthCalloutIcon = document.getElementById('dashboard-health-callout-icon');
    const healthCalloutBadge = document.getElementById('dashboard-health-callout-badge');
    const healthCalloutText = document.getElementById('dashboard-health-callout-text');

    if (healthCallout) {
        healthCallout.style.borderLeftColor = category.colorHex;
    }

    if (healthCalloutIcon) {
        healthCalloutIcon.style.backgroundColor = category.bgLightHex;
        healthCalloutIcon.style.color = category.colorHex;
    }

    if (healthCalloutBadge) {
        const maxRangeStr = category.max > 500 ? '500+' : category.max;
        healthCalloutBadge.textContent = `${category.name} (AQI ${category.min}–${maxRangeStr})`;
        healthCalloutBadge.className = `status-badge ${category.badgeClass}`;
    }

    if (healthCalloutText) {
        healthCalloutText.textContent = category.fullAdvice;
    }
}

/**
 * Initializes interactive events for the AQI Dashboard Scale.
 */
function initAQIInteractivity() {
    const scaleCards = document.querySelectorAll('.dashboard-scale-card');

    scaleCards.forEach(card => {
        card.addEventListener('click', () => {
            const demoAqi = card.getAttribute('data-demo-aqi');
            const demoPM25 = card.getAttribute('data-demo-pm25');
            const demoPM10 = card.getAttribute('data-demo-pm10');

            if (demoAqi) {
                updateDataStatusBadges('demo');
                updateDashboardAQI(Number(demoAqi), {
                    pm25: demoPM25,
                    pm10: demoPM10
                });

                const aqiCard = document.getElementById('dashboard-aqi-card');
                if (aqiCard) {
                    aqiCard.style.transform = 'scale(1.02)';
                    setTimeout(() => {
                        aqiCard.style.transform = '';
                    }, 220);
                }
            }
        });
    });

    updateDashboardAQI(42);
    updateDataStatusBadges('demo');
}

/**
 * ==========================================================================
 * Interactive Weather Dashboard & 5-Day Forecast
 * ==========================================================================
 */

/**
 * Helper to render clean weather SVG icons.
 * @param {string} iconType - 'sun', 'cloud', 'rain', 'cloud-sun', 'fog', 'snow'
 * @param {number} size - Size in pixels
 * @param {string} strokeColor - Stroke hex/rgb color
 * @returns {string} SVG HTML string
 */
function getWeatherSvg(iconType, size = 60, strokeColor = '#0284c7') {
    switch (iconType) {
        case 'cloud':
            return `
                <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
                </svg>
            `;
        case 'rain':
            return `
                <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
                    <path d="M8 19v2M12 19v2M16 19v2"/>
                </svg>
            `;
        case 'cloud-sun':
            return `
                <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 2v2M4.93 4.93l1.41 1.41M2 12h2M20 12h2"/>
                    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
                </svg>
            `;
        case 'fog':
            return `
                <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 14h16M4 18h16M4 10h16"/>
                </svg>
            `;
        case 'snow':
            return `
                <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.5 17H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
                    <path d="M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01"/>
                </svg>
            `;
        case 'sun':
        default:
            return `
                <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="4"/>
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                </svg>
            `;
    }
}

/**
 * Maps Open-Meteo WMO weather codes to appropriate SVGs and stroke colors.
 */
function getWeatherIconForCode(weatherCode, size = 60) {
    const code = Number(weatherCode);
    if (isNaN(code) || code === 0) {
        return getWeatherSvg('sun', size, '#f59e0b');
    }
    if (code === 1 || code === 2) {
        return getWeatherSvg('cloud-sun', size, '#0284c7');
    }
    if (code === 3) {
        return getWeatherSvg('cloud', size, '#64748b');
    }
    if (code === 45 || code === 48) {
        return getWeatherSvg('fog', size, '#94a3b8');
    }
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
        return getWeatherSvg('rain', size, '#0284c7');
    }
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
        return getWeatherSvg('snow', size, '#38bdf8');
    }
    if (code >= 95 && code <= 99) {
        return getWeatherSvg('rain', size, '#dc2626');
    }
    return getWeatherSvg('cloud-sun', size, '#0284c7');
}

/**
 * Puts Weather Information section into a loading state while fetching live data.
 */
function setWeatherSectionLoading(cityName) {
    const weatherSectionBadge = document.getElementById('weather-section-status-badge');
    const weatherHeroTag = document.getElementById('weather-hero-data-tag');
    const weatherParamsTag = document.getElementById('weather-params-data-tag');
    const weatherForecastTag = document.getElementById('weather-forecast-data-tag');
    const statusAlert = document.getElementById('weather-status-alert');

    if (weatherSectionBadge) {
        weatherSectionBadge.className = 'demo-tag';
        weatherSectionBadge.innerHTML = '<span class="loading-spinner-sm"></span> FETCHING LIVE WEATHER...';
        weatherSectionBadge.title = 'Connecting to Open-Meteo Weather API...';
    }
    const loadChip = '<span class="loading-chip"><span class="loading-spinner-sm"></span> Fetching Live Data...</span>';
    if (weatherHeroTag) weatherHeroTag.innerHTML = loadChip;
    if (weatherParamsTag) weatherParamsTag.innerHTML = loadChip;
    if (weatherForecastTag) weatherForecastTag.innerHTML = loadChip;

    document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
        tag.innerHTML = '<span class="loading-chip"><span class="loading-spinner-sm"></span> Fetching...</span>';
    });

    const heroTemp = document.getElementById('weather-hero-temp');
    if (heroTemp) heroTemp.textContent = '...';
    const condTitle = document.getElementById('weather-condition-title');
    if (condTitle) condTitle.textContent = 'Fetching current conditions...';
    const tempRange = document.getElementById('weather-temp-range');
    if (tempRange) tempRange.textContent = 'High: ... • Low: ... • Precipitation: ...';
    const summary = document.getElementById('weather-summary-text');
    if (summary) summary.textContent = `Connecting to Open-Meteo Weather API for ${escapeHtml(cityName || 'selected location')}...`;

    const feelsLike = document.getElementById('weather-feels-like');
    if (feelsLike) feelsLike.textContent = '...';
    const humidity = document.getElementById('weather-humidity');
    if (humidity) humidity.textContent = '...';
    const wind = document.getElementById('weather-wind-speed');
    if (wind) wind.innerHTML = '...';
    const visibility = document.getElementById('weather-visibility');
    if (visibility) visibility.innerHTML = '...';
    const pressure = document.getElementById('weather-pressure');
    if (pressure) pressure.innerHTML = '...';

    if (statusAlert) {
        statusAlert.style.display = 'none';
        statusAlert.innerHTML = '';
    }
}

/**
 * Puts Weather Information section into an error state when API request fails.
 */
function setWeatherSectionError(errorMessage, retryCallback) {
    const weatherSectionBadge = document.getElementById('weather-section-status-badge');
    const weatherHeroTag = document.getElementById('weather-hero-data-tag');
    const weatherParamsTag = document.getElementById('weather-params-data-tag');
    const weatherForecastTag = document.getElementById('weather-forecast-data-tag');
    const statusAlert = document.getElementById('weather-status-alert');

    if (weatherSectionBadge) {
        weatherSectionBadge.className = 'status-badge-unavailable';
        weatherSectionBadge.innerHTML = '<span class="unavailable-dot"></span> WEATHER UNAVAILABLE – API ERROR';
        weatherSectionBadge.title = errorMessage || 'Failed to fetch Open-Meteo weather data';
    }
    const unavailChip = '<span class="unavailable-chip">Weather Unavailable</span>';
    if (weatherHeroTag) weatherHeroTag.innerHTML = unavailChip;
    if (weatherParamsTag) weatherParamsTag.innerHTML = unavailChip;
    if (weatherForecastTag) weatherForecastTag.innerHTML = '<span class="unavailable-chip">Forecast Unavailable</span>';

    document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
        tag.innerHTML = '<span class="unavailable-chip">Unavailable</span>';
    });

    const heroTemp = document.getElementById('weather-hero-temp');
    if (heroTemp) heroTemp.textContent = '--';
    const condTitle = document.getElementById('weather-condition-title');
    if (condTitle) condTitle.textContent = 'Weather Data Unavailable';
    const tempRange = document.getElementById('weather-temp-range');
    if (tempRange) tempRange.textContent = 'High: -- • Low: -- • Precipitation: --';
    const summary = document.getElementById('weather-summary-text');
    if (summary) summary.textContent = `Unable to retrieve live Open-Meteo weather data. ${escapeHtml(errorMessage || 'Please check that the backend server is running.')}`;

    const feelsLike = document.getElementById('weather-feels-like');
    if (feelsLike) feelsLike.textContent = '--';
    const feelsLikeDesc = document.getElementById('weather-feels-like-desc');
    if (feelsLikeDesc) feelsLikeDesc.textContent = 'Data unavailable';

    const humidity = document.getElementById('weather-humidity');
    if (humidity) humidity.textContent = '--';
    const humidityDesc = document.getElementById('weather-humidity-desc');
    if (humidityDesc) humidityDesc.textContent = 'Data unavailable';

    const wind = document.getElementById('weather-wind-speed');
    if (wind) wind.innerHTML = '--';
    const windDesc = document.getElementById('weather-wind-desc');
    if (windDesc) windDesc.textContent = 'Data unavailable';

    const visibility = document.getElementById('weather-visibility');
    if (visibility) visibility.innerHTML = '--';
    const visibilityDesc = document.getElementById('weather-visibility-desc');
    if (visibilityDesc) visibilityDesc.textContent = 'Data unavailable';

    const pressure = document.getElementById('weather-pressure');
    if (pressure) pressure.innerHTML = '--';
    const pressureDesc = document.getElementById('weather-pressure-desc');
    if (pressureDesc) pressureDesc.textContent = 'Data unavailable';

    const forecastGrid = document.getElementById('weather-forecast-grid');
    if (forecastGrid) {
        forecastGrid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 2rem; text-align: center; color: var(--text-muted); background: #f8fafc; border-radius: var(--radius-md); border: 1.5px dashed var(--border-color);">
                <p style="margin: 0; font-weight: 600; color: #991b1b;">5-Day Forecast Data Unavailable</p>
                <p style="margin: 0.35rem 0 0 0; font-size: 0.82rem;">Could not connect to Open-Meteo weather endpoint.</p>
            </div>
        `;
    }

    if (statusAlert) {
        statusAlert.className = 'search-feedback visible is-error';
        statusAlert.style.display = 'block';
        statusAlert.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem; width: 100%;">
                <div style="display: flex; align-items: center; gap: 0.5rem;">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <div><strong>Open-Meteo Weather Error:</strong> ${escapeHtml(errorMessage || 'Could not fetch weather data.')}</div>
                </div>
                <button type="button" class="btn btn-sm btn-primary" id="btn-weather-retry" style="padding: 0.35rem 0.85rem; font-size: 0.8rem; cursor: pointer;">
                    Retry Live Weather
                </button>
            </div>
        `;
        const retryBtn = document.getElementById('btn-weather-retry');
        if (retryBtn && typeof retryCallback === 'function') {
            retryBtn.addEventListener('click', () => {
                retryCallback();
            });
        }
    }
}

/**
 * Displays live Open-Meteo weather data in the Weather Information section.
 * Renders actual temperature, feels-like, humidity, wind speed, condition, high/low, and precipitation.
 */
function renderLiveWeatherData(w, cityName, coords) {
    if (!w) return;

    isWeatherInSimulationMode = false;
    lastFetchedWeatherData = w;

    const weatherSectionBadge = document.getElementById('weather-section-status-badge');
    const weatherCityDisplay = document.getElementById('weather-city-display');
    const weatherHeroTag = document.getElementById('weather-hero-data-tag');
    const weatherParamsTag = document.getElementById('weather-params-data-tag');
    const weatherForecastTag = document.getElementById('weather-forecast-data-tag');
    const statusAlert = document.getElementById('weather-status-alert');

    if (statusAlert) {
        statusAlert.style.display = 'none';
        statusAlert.innerHTML = '';
    }

    // 1. City display & Live status badge
    if (weatherCityDisplay) {
        const coordsText = coords && coords.latitude !== undefined && coords.longitude !== undefined
            ? ` (${coords.latitude >= 0 ? coords.latitude.toFixed(2) + '°N' : Math.abs(coords.latitude).toFixed(2) + '°S'}, ${coords.longitude >= 0 ? coords.longitude.toFixed(2) + '°E' : Math.abs(coords.longitude).toFixed(2) + '°W'})`
            : '';
        weatherCityDisplay.innerHTML = `${escapeHtml(cityName)}<span style="font-size: 0.8rem; font-weight: 500; color: var(--text-muted); margin-left: 0.4rem;">${coordsText}</span>`;
    }

    if (weatherSectionBadge) {
        weatherSectionBadge.className = 'live-tag live-active';
        weatherSectionBadge.innerHTML = '<span class="live-dot"></span> LIVE DATA – OPEN-METEO';
        weatherSectionBadge.title = 'Real-time telemetry loaded from Open-Meteo Forecast API';
    }

    const liveChipHtml = '<span class="live-chip"><span class="live-dot-sm"></span> Live Open-Meteo</span>';
    if (weatherHeroTag) weatherHeroTag.innerHTML = liveChipHtml;
    if (weatherParamsTag) weatherParamsTag.innerHTML = liveChipHtml;
    if (weatherForecastTag) weatherForecastTag.innerHTML = liveChipHtml;

    document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
        tag.innerHTML = '<span class="live-chip"><span class="live-dot-sm"></span> Live Weather</span>';
    });

    // 2. Main Hero Card
    const temp = w.temperature !== null && w.temperature !== undefined ? Math.round(w.temperature * 10) / 10 : '--';
    const tempUnit = w.temperature_unit || '°C';
    const feelsLike = w.apparent_temperature !== null && w.apparent_temperature !== undefined ? Math.round(w.apparent_temperature * 10) / 10 : temp;
    const feelsUnit = w.apparent_temperature_unit || '°C';
    const humidity = w.relative_humidity !== null && w.relative_humidity !== undefined ? Math.round(w.relative_humidity) : '--';
    const humidityUnit = w.relative_humidity_unit || '%';
    const wind = w.wind_speed !== null && w.wind_speed !== undefined ? Math.round(w.wind_speed * 10) / 10 : '--';
    const windUnit = w.wind_speed_unit || 'km/h';
    const condition = w.weather_condition || 'Normal';
    const weatherCode = w.weather_code;

    // High / Low / Precipitation (Rule 3 & 8: display actual values wherever supported, do not invent)
    const tempHigh = w.temp_high !== null && w.temp_high !== undefined ? `${Math.round(w.temp_high * 10) / 10}°C` : '--';
    const tempLow = w.temp_low !== null && w.temp_low !== undefined ? `${Math.round(w.temp_low * 10) / 10}°C` : '--';
    const precipStr = w.precipitation !== null && w.precipitation !== undefined ? `${w.precipitation} ${w.precipitation_unit || 'mm'}` : '--';

    const heroTempElem = document.getElementById('weather-hero-temp');
    if (heroTempElem) heroTempElem.textContent = temp;

    const heroIconElem = document.getElementById('weather-hero-icon');
    if (heroIconElem) heroIconElem.innerHTML = getWeatherIconForCode(weatherCode, 60);

    const conditionTitleElem = document.getElementById('weather-condition-title');
    if (conditionTitleElem) conditionTitleElem.textContent = condition;

    const rangeElem = document.getElementById('weather-temp-range');
    if (rangeElem) {
        rangeElem.textContent = `High: ${tempHigh} • Low: ${tempLow} • Precipitation: ${precipStr}`;
    }

    const summaryElem = document.getElementById('weather-summary-text');
    if (summaryElem) {
        summaryElem.textContent = `Current Conditions – Open-Meteo for ${cityName}: ${condition} with an ambient temperature of ${temp}${tempUnit} (apparent: ${feelsLike}${feelsUnit}), relative humidity at ${humidity}${humidityUnit}, and wind speed of ${wind} ${windUnit}.`;
    }

    // 3. 5 Atmospheric Metric Cards
    // Feels Like
    const feelsLikeElem = document.getElementById('weather-feels-like');
    if (feelsLikeElem) feelsLikeElem.textContent = `${feelsLike}${feelsUnit}`;
    const feelsLikeDesc = document.getElementById('weather-feels-like-desc');
    if (feelsLikeDesc) {
        const fNum = Number(feelsLike);
        if (isNaN(fNum)) {
            feelsLikeDesc.textContent = 'Current apparent thermal index';
        } else if (fNum < 10) {
            feelsLikeDesc.textContent = 'Cool / chilly thermal sensation';
        } else if (fNum <= 24) {
            feelsLikeDesc.textContent = 'Optimal & pleasant skin comfort';
        } else if (fNum <= 32) {
            feelsLikeDesc.textContent = 'Warm / moderate heat index';
        } else {
            feelsLikeDesc.textContent = 'Hot / high heat index';
        }
    }

    // Humidity
    const humElem = document.getElementById('weather-humidity');
    if (humElem) humElem.textContent = `${humidity}${humidityUnit}`;
    const humDesc = document.getElementById('weather-humidity-desc');
    if (humDesc) humDesc.textContent = getLiveHumidityDesc(humidity);

    // Wind Speed
    const windElem = document.getElementById('weather-wind-speed');
    if (windElem) windElem.innerHTML = `${wind} <span class="weather-metric-unit">${windUnit}</span>`;
    const windDesc = document.getElementById('weather-wind-desc');
    if (windDesc) windDesc.textContent = getLiveWindDesc(wind);

    // Visibility (Do not invent: if not provided by API, clearly state so)
    const visElem = document.getElementById('weather-visibility');
    const visDesc = document.getElementById('weather-visibility-desc');
    if (w.visibility !== null && w.visibility !== undefined) {
        if (visElem) visElem.innerHTML = `${w.visibility} <span class="weather-metric-unit">${w.visibility_unit || 'km'}</span>`;
        if (visDesc) {
            visDesc.textContent = w.visibility >= 10
                ? 'Clean, clear horizon view'
                : (w.visibility >= 5 ? 'Moderate atmospheric clarity' : 'Reduced visibility / haze');
        }
    } else {
        if (visElem) visElem.innerHTML = '--';
        if (visDesc) visDesc.textContent = 'Data not provided by API';
    }

    // Pressure (Do not invent: if not provided by API, clearly state so)
    const presElem = document.getElementById('weather-pressure');
    const presDesc = document.getElementById('weather-pressure-desc');
    if (w.pressure !== null && w.pressure !== undefined) {
        if (presElem) presElem.innerHTML = `${w.pressure} <span class="weather-metric-unit">${w.pressure_unit || 'hPa'}</span>`;
        if (presDesc) {
            presDesc.textContent = w.pressure >= 1013
                ? 'Stable high-pressure atmospheric system'
                : 'Low-pressure atmospheric system';
        }
    } else {
        if (presElem) presElem.innerHTML = '--';
        if (presDesc) presDesc.textContent = 'Data not provided by API';
    }

    // 4. Render 5-Day Weather Forecast from Open-Meteo
    const forecastGrid = document.getElementById('weather-forecast-grid');
    if (forecastGrid) {
        forecastGrid.innerHTML = '';
        const dailyList = w.daily_forecast || [];

        if (dailyList.length > 0) {
            dailyList.forEach((dayData, index) => {
                const card = document.createElement('div');
                card.className = `forecast-card ${index === 0 ? 'is-active-day' : ''}`;
                card.setAttribute('role', 'button');
                card.setAttribute('tabindex', '0');

                // Day name calculation
                let dayLabel = 'Day ' + (index + 1);
                if (index === 0) {
                    dayLabel = 'Today';
                } else if (dayData.date) {
                    try {
                        const parsedDate = new Date(dayData.date + 'T12:00:00Z');
                        dayLabel = parsedDate.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
                    } catch (_) {
                        dayLabel = dayData.date;
                    }
                }

                card.setAttribute('title', `Forecast for ${dayLabel}: ${dayData.weather_condition}`);

                const high = dayData.temp_max !== null && dayData.temp_max !== undefined ? Math.round(dayData.temp_max) + '°C' : '--';
                const low = dayData.temp_min !== null && dayData.temp_min !== undefined ? Math.round(dayData.temp_min) + '°C' : '--';
                const precip = dayData.precipitation_sum !== null && dayData.precipitation_sum !== undefined ? dayData.precipitation_sum + ' mm' : '0 mm';

                card.innerHTML = `
                    <span class="forecast-day">${escapeHtml(dayLabel)}</span>
                    <div class="forecast-icon" aria-hidden="true">
                        ${getWeatherIconForCode(dayData.weather_code, 28)}
                    </div>
                    <span class="forecast-condition">${escapeHtml(dayData.weather_condition || 'Clear')}</span>
                    <div class="forecast-temps">
                        <span class="temp-high">${high}</span>
                        <span class="temp-low">${low}</span>
                    </div>
                    <span class="forecast-meta">Precip: ${escapeHtml(precip)}</span>
                    <span class="callout-live-notice" style="margin-top: 4px; font-size: 0.65rem;"><span class="live-dot-sm"></span> Open-Meteo</span>
                `;

                // Click listener: preview selected forecast day in the hero card
                card.addEventListener('click', () => {
                    document.querySelectorAll('.forecast-card').forEach(c => c.classList.remove('is-active-day'));
                    card.classList.add('is-active-day');

                    if (heroIconElem) heroIconElem.innerHTML = getWeatherIconForCode(dayData.weather_code, 60);
                    if (heroTempElem) heroTempElem.textContent = dayData.temp_max !== null ? Math.round(dayData.temp_max) : '--';
                    if (conditionTitleElem) conditionTitleElem.textContent = `${dayData.weather_condition} (Forecast: ${dayLabel})`;
                    if (rangeElem) rangeElem.textContent = `High: ${high} • Low: ${low} • Precipitation: ${precip}`;
                    if (summaryElem) summaryElem.textContent = `Open-Meteo forecast prediction for ${cityName} on ${dayLabel}: ${dayData.weather_condition} with high of ${high} and low of ${low}.`;
                });

                forecastGrid.appendChild(card);
            });
        } else {
            forecastGrid.innerHTML = `
                <div style="grid-column: 1 / -1; padding: 1.5rem; text-align: center; color: var(--text-muted); background: #f8fafc; border-radius: var(--radius-md);">
                    Open-Meteo 5-day forecast will update as live data streams.
                </div>
            `;
        }
    }

    // 5. Active button state in switcher
    const livePill = document.getElementById('btn-weather-live');
    if (livePill) {
        livePill.classList.add('is-active');
        livePill.setAttribute('aria-pressed', 'true');
    }
    document.querySelectorAll('.btn-condition-pill:not(#btn-weather-live)').forEach(btn => {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-pressed', 'false');
    });
}

/**
 * Loads real-time Open-Meteo weather for a selected city from the Weather section search.
 * Connects city latitude and longitude to GET /weather?latitude=LATITUDE&longitude=LONGITUDE.
 */
async function loadLiveWeatherForCity(city) {
    if (!city || city.latitude === undefined || city.longitude === undefined) return;

    const weatherInput = document.getElementById('weather-search-input');
    const weatherFeedback = document.getElementById('weather-search-feedback');
    const suggestionsContainer = document.getElementById('weather-city-suggestions');

    if (suggestionsContainer) {
        suggestionsContainer.style.display = 'none';
        suggestionsContainer.innerHTML = '';
    }

    const cityFullName = city.country ? `${city.name}, ${city.country}` : city.name;
    currentSelectedCity = cityFullName;
    currentCityCoords = {
        name: city.name,
        country: city.country || '',
        latitude: city.latitude,
        longitude: city.longitude
    };

    if (weatherInput) {
        weatherInput.value = cityFullName;
    }
    const heroInput = document.getElementById('hero-search-input');
    if (heroInput) {
        heroInput.value = cityFullName;
    }
    const mapInput = document.getElementById('map-search-input');
    if (mapInput) {
        mapInput.value = cityFullName;
    }

    // Set loading indicator
    setWeatherSectionLoading(cityFullName);

    if (weatherFeedback) {
        weatherFeedback.className = 'search-feedback visible is-success';
        weatherFeedback.innerHTML = `
            <div class="search-loading-row">
                <span class="loading-spinner"></span>
                <span>Connecting to Open-Meteo Weather API for <strong>${escapeHtml(cityFullName)}</strong> (Lat: ${city.latitude.toFixed(2)}°, Lon: ${city.longitude.toFixed(2)}°)...</span>
            </div>
        `;
    }

    try {
        const weatherData = await fetchCityWeather(city.latitude, city.longitude);
        if (!weatherData || !weatherData.weather) {
            throw new Error('Weather data unavailable from Open-Meteo response.');
        }

        // Render actual live Open-Meteo weather values & switch badge to LIVE DATA – OPEN-METEO
        renderLiveWeatherData(weatherData.weather, cityFullName, city);

        // Success banner
        if (weatherFeedback) {
            weatherFeedback.className = 'search-feedback visible is-success';
            weatherFeedback.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <div>
                    Current Conditions – Open-Meteo telemetry active for <strong>${escapeHtml(cityFullName)}</strong> (Lat: ${city.latitude.toFixed(2)}°, Lon: ${city.longitude.toFixed(2)}°).
                    <span class="live-tag" style="margin-left: 0.5rem;"><span class="live-dot"></span> LIVE DATA – OPEN-METEO</span>
                </div>
            `;
        }

        // Also fetch air quality in background so dashboard stays in sync
        fetchCityAirQuality(city.latitude, city.longitude)
            .then(airData => {
                if (airData && airData.aqi_standards) {
                    const usAqi = airData.aqi_standards.us_aqi || {};
                    const primaryVal = usAqi.value !== null && usAqi.value !== undefined ? Math.round(usAqi.value) : 42;
                    const pollutants = airData.pollutants || {};
                    updateDashboardAQI(primaryVal, {
                        pm25: pollutants.pm2_5 ? pollutants.pm2_5.value : null,
                        pm10: pollutants.pm10 ? pollutants.pm10.value : null
                    });
                    const dashboardCityDisplay = document.getElementById('dashboard-city-display');
                    if (dashboardCityDisplay) dashboardCityDisplay.textContent = cityFullName;

                    // Render pollutants and live health recommendations in Understand Your Air Quality
                    renderLivePollutantsData(airData, cityFullName);
                } else {
                    setPollutantsUnavailable();
                }
            })
            .catch(() => {
                setPollutantsUnavailable();
            });

    } catch (err) {
        console.warn('Weather fetch failed:', err);
        setWeatherSectionError(err.message || 'Unable to connect to Open-Meteo weather endpoint.', () => loadLiveWeatherForCity(city));
        if (weatherFeedback) {
            weatherFeedback.className = 'search-feedback visible is-error';
            weatherFeedback.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <div><strong>Weather Retrieval Failed:</strong> ${escapeHtml(err.message || 'Unknown network error.')}</div>
            `;
        }
    }
}

/**
 * Fetches real weather data from the FastAPI backend /weather endpoint
 * for the currently selected city coordinates.
 */
async function loadLiveWeatherForCurrentCity() {
    if (!currentCityCoords || currentCityCoords.latitude === undefined || currentCityCoords.longitude === undefined) {
        return;
    }
    await loadLiveWeatherForCity(currentCityCoords);
}

/**
 * Updates the Weather Dashboard in Simulation Mode (Sunny, Cloudy, Rainy).
 * Clearly labelled as Demonstration Simulation.
 */
function updateWeatherDashboard(conditionKey = 'sunny', cityName = currentSelectedCity, customOverrides = null) {
    currentActiveCondition = conditionKey;
    isWeatherInSimulationMode = true;
    const baseProfile = WEATHER_PROFILES[conditionKey] || WEATHER_PROFILES.sunny;
    const profile = customOverrides ? { ...baseProfile, ...customOverrides } : baseProfile;

    // 1. Update City Name Display in Weather Section
    const weatherCityDisplay = document.getElementById('weather-city-display');
    if (weatherCityDisplay) {
        weatherCityDisplay.innerHTML = `${escapeHtml(cityName)} <span style="font-size: 0.8rem; font-weight: 600; color: #b45309; background: #fef3c7; padding: 0.15rem 0.5rem; border-radius: var(--radius-full); margin-left: 0.4rem;">Demo Simulation</span>`;
    }

    // 2. Update Status Badges & Chips to explicitly indicate Simulation Mode
    const weatherSectionBadge = document.getElementById('weather-section-status-badge');
    if (weatherSectionBadge) {
        weatherSectionBadge.className = 'demo-tag';
        weatherSectionBadge.innerHTML = `
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
            DEMO DATA – SIMULATION MODE
        `;
        weatherSectionBadge.title = 'Demonstration simulation active. Click "Live Weather" to return to real data.';
    }

    const demoSimTag = 'Demo Simulation – Not Live';
    const weatherHeroTag = document.getElementById('weather-hero-data-tag');
    if (weatherHeroTag) weatherHeroTag.innerHTML = demoSimTag;
    const weatherParamsTag = document.getElementById('weather-params-data-tag');
    if (weatherParamsTag) weatherParamsTag.innerHTML = demoSimTag;
    const weatherForecastTag = document.getElementById('weather-forecast-data-tag');
    if (weatherForecastTag) weatherForecastTag.innerHTML = demoSimTag;
    document.querySelectorAll('.weather-section .weather-data-tag').forEach(tag => {
        tag.innerHTML = demoSimTag;
    });

    const statusAlert = document.getElementById('weather-status-alert');
    if (statusAlert) {
        statusAlert.style.display = 'none';
        statusAlert.innerHTML = '';
    }

    // 3. Update Weather Hero Card: Temperature, Icon, Condition & Summary
    const heroIconElem = document.getElementById('weather-hero-icon');
    const heroTempElem = document.getElementById('weather-hero-temp');
    const heroConditionElem = document.getElementById('weather-condition-title');
    const heroRangeElem = document.getElementById('weather-temp-range');
    const heroSummaryElem = document.getElementById('weather-summary-text');

    if (heroIconElem) {
        heroIconElem.innerHTML = getWeatherSvg(profile.iconType, 60, profile.iconColor);
    }
    if (heroTempElem) {
        heroTempElem.textContent = profile.temp;
    }
    if (heroConditionElem) {
        heroConditionElem.textContent = `${profile.conditionTitle} (Simulated)`;
    }
    if (heroRangeElem) {
        heroRangeElem.textContent = `High: ${profile.tempHigh}°C • Low: ${profile.tempLow}°C • Precipitation: ${profile.precipitation} (Simulated)`;
    }
    if (heroSummaryElem) {
        heroSummaryElem.textContent = `${profile.summary} (Simulated demonstration values).`;
    }

    // 4. Update 5 Atmospheric Metric Cards
    const feelsLikeVal = document.getElementById('weather-feels-like');
    const feelsLikeDesc = document.getElementById('weather-feels-like-desc');
    if (feelsLikeVal) feelsLikeVal.textContent = `${profile.feelsLike}°C`;
    if (feelsLikeDesc) feelsLikeDesc.textContent = `${profile.feelsLikeDesc} (Simulated)`;

    const humidityVal = document.getElementById('weather-humidity');
    const humidityDesc = document.getElementById('weather-humidity-desc');
    if (humidityVal) humidityVal.textContent = `${profile.humidity}%`;
    if (humidityDesc) humidityDesc.textContent = `${profile.humidityDesc} (Simulated)`;

    const windSpeedVal = document.getElementById('weather-wind-speed');
    const windSpeedDesc = document.getElementById('weather-wind-desc');
    if (windSpeedVal) windSpeedVal.innerHTML = `${profile.windSpeed} <span class="weather-metric-unit">km/h</span>`;
    if (windSpeedDesc) windSpeedDesc.textContent = `${profile.windDesc} (Simulated)`;

    const visibilityVal = document.getElementById('weather-visibility');
    const visibilityDesc = document.getElementById('weather-visibility-desc');
    if (visibilityVal) visibilityVal.innerHTML = `${profile.visibility} <span class="weather-metric-unit">km</span>`;
    if (visibilityDesc) visibilityDesc.textContent = `${profile.visibilityDesc} (Simulated)`;

    const pressureVal = document.getElementById('weather-pressure');
    const pressureDesc = document.getElementById('weather-pressure-desc');
    if (pressureVal) pressureVal.innerHTML = `${profile.pressure} <span class="weather-metric-unit">hPa</span>`;
    if (pressureDesc) pressureDesc.textContent = `${profile.pressureDesc} (Simulated)`;

    // 5. Render Simulated 5-Day Weather Forecast
    const forecastGrid = document.getElementById('weather-forecast-grid');
    if (forecastGrid && profile.forecast) {
        forecastGrid.innerHTML = '';

        profile.forecast.forEach((dayData, index) => {
            const card = document.createElement('div');
            card.className = `forecast-card ${index === 0 ? 'is-active-day' : ''}`;
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('title', `Preview ${dayData.day}: ${dayData.condition}`);

            card.innerHTML = `
                <span class="forecast-day">${dayData.day}</span>
                <div class="forecast-icon" aria-hidden="true">
                    ${getWeatherSvg(dayData.icon, 28, '#0284c7')}
                </div>
                <span class="forecast-condition">${dayData.condition}</span>
                <div class="forecast-temps">
                    <span class="temp-high">${dayData.high}°C</span>
                    <span class="temp-low">${dayData.low}°C</span>
                </div>
                <span class="forecast-meta">${dayData.aqiStatus} (AQI ${dayData.aqi})</span>
                <span class="callout-demo-notice" style="margin-top: 4px; font-size: 0.65rem;">Demo Simulation</span>
            `;

            card.addEventListener('click', () => {
                document.querySelectorAll('.forecast-card').forEach(c => c.classList.remove('is-active-day'));
                card.classList.add('is-active-day');

                if (heroIconElem) heroIconElem.innerHTML = getWeatherSvg(dayData.icon, 60, '#0284c7');
                if (heroTempElem) heroTempElem.textContent = dayData.high;
                if (heroConditionElem) heroConditionElem.textContent = `${dayData.condition} (Simulated: ${dayData.day})`;
                if (heroRangeElem) heroRangeElem.textContent = `High: ${dayData.high}°C • Low: ${dayData.low}°C • Predicted AQI: ${dayData.aqi}`;
                if (heroSummaryElem) heroSummaryElem.textContent = `Simulated forecast outlook for ${dayData.day}. Values are demo placeholders.`;
            });

            forecastGrid.appendChild(card);
        });
    }

    // 6. Highlight active button in switcher
    const livePill = document.getElementById('btn-weather-live');
    if (livePill) {
        livePill.classList.remove('is-active');
        livePill.setAttribute('aria-pressed', 'false');
    }
    document.querySelectorAll('.btn-condition-pill:not(#btn-weather-live)').forEach(btn => {
        if (btn.getAttribute('data-condition') === conditionKey) {
            btn.classList.add('is-active');
            btn.setAttribute('aria-pressed', 'true');
        } else {
            btn.classList.remove('is-active');
            btn.setAttribute('aria-pressed', 'false');
        }
    });
}

/**
 * Initializes interactive events for the Weather condition simulator buttons
 * and triggers initial live weather retrieval for the selected city.
 */
function initWeatherInteractivity() {
    const liveBtn = document.getElementById('btn-weather-live');
    const simulationButtons = document.querySelectorAll('.btn-condition-pill:not(#btn-weather-live)');

    if (liveBtn) {
        liveBtn.addEventListener('click', () => {
            if (lastFetchedWeatherData && !isWeatherInSimulationMode) {
                return;
            }
            if (lastFetchedWeatherData) {
                renderLiveWeatherData(lastFetchedWeatherData, currentSelectedCity, currentCityCoords);
            } else {
                loadLiveWeatherForCurrentCity();
            }
        });
    }

    simulationButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const cond = btn.getAttribute('data-condition');
            if (cond && WEATHER_PROFILES[cond]) {
                updateWeatherDashboard(cond, currentSelectedCity);

                // Add brief visual pulse on weather hero card
                const weatherHero = document.getElementById('weather-hero-card');
                if (weatherHero) {
                    weatherHero.style.transform = 'scale(1.01)';
                    setTimeout(() => {
                        weatherHero.style.transform = '';
                    }, 220);
                }
            }
        });
    });

    // Initial weather render: fetch live Open-Meteo weather for the selected city
    loadLiveWeatherForCurrentCity();
}

/**
 * ==========================================================================
 * Future API Integration Hook (Placeholders)
 * ==========================================================================
 */
async function fetchLiveAQIData(cityName) {
    console.info(`[API Integration Ready] Live AQI data endpoint ready to be wired for: ${cityName}`);
}

/**
 * Future Weather API Integration Hook
 * Once external API credentials (e.g., OpenWeatherMap, WeatherAPI) are authorized,
 * this function will fetch live weather data and call updateWeatherDashboard().
 * 
 * Example future implementation:
 * async function fetchLiveWeatherData(cityName) {
 *     const apiKey = 'YOUR_WEATHER_API_KEY';
 *     const response = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(cityName)}&units=metric&appid=${apiKey}`);
 *     const data = await response.json();
 *     if (data && data.main) {
 *         const conditionKey = data.weather[0].main.toLowerCase().includes('rain') ? 'rainy' :
 *                              data.weather[0].main.toLowerCase().includes('cloud') ? 'cloudy' : 'sunny';
 *         updateWeatherDashboard(conditionKey, cityName, {
 *             temp: Math.round(data.main.temp),
 *             feelsLike: Math.round(data.main.feels_like),
 *             humidity: data.main.humidity,
 *             windSpeed: Math.round(data.wind.speed * 3.6),
 *             pressure: data.main.pressure,
 *             visibility: Math.round((data.visibility || 10000) / 1000),
 *             conditionTitle: data.weather[0].description
 *         });
 *     }
 * }
 */
async function fetchLiveWeatherData(cityName) {
    console.info(`[Weather API Integration Ready] Live weather endpoint ready to be wired for: ${cityName}`);
}

/**
 * ==========================================================================
 * Interactive AI Assistant Chat Interface (Educational Demo Mode)
 * ==========================================================================
 * Features:
 * - Predefined educational knowledge base for:
 *   1. What is AQI?
 *   2. What is PM2.5?
 *   3. How can I protect myself from air pollution?
 *   4. What does poor air quality mean?
 * - Real-time message dispatch and chat display
 * - Interactive suggested question prompt buttons
 * - Helpful fallback message for unsupported queries
 * - Transparent "Demo Assistant" labeling without pretending to be a live model
 * - Future backend proxy / generative AI API integration hook
 */

/**
 * Predefined Educational Knowledge Base
 */
const EDUCATIONAL_RESPONSES = [
    {
        topic: 'aqi',
        keywords: ['aqi', 'air quality index', 'what is aqi', 'meaning of aqi', 'define aqi', 'explain aqi'],
        title: 'What is AQI (Air Quality Index)?',
        responseHtml: `
            <p><strong>The Air Quality Index (AQI)</strong> is a standardized public scale used by environmental agencies worldwide to communicate how clean or polluted ambient air is on any given day.</p>
            <p>The scale typically ranges from <strong>0 to 500+</strong>, categorized into 5 primary health tiers:</p>
            <ul>
                <li><strong>Good (0 – 50)</strong>: Optimal air quality; clean, fresh air with minimal or no health impact.</li>
                <li><strong>Satisfactory (51 – 100)</strong>: Acceptable air; minor breathing discomfort possible only for unusually sensitive individuals.</li>
                <li><strong>Moderate (101 – 200)</strong>: Breathing discomfort for sensitive groups (children, seniors, individuals with asthma).</li>
                <li><strong>Poor (201 – 300)</strong>: Unhealthy air; general public should reduce prolonged outdoor exertion.</li>
                <li><strong>Very Poor (301 – 500+)</strong>: Health warning of hazardous conditions; avoid outdoor exertion and seal windows.</li>
            </ul>
        `
    },
    {
        topic: 'pm25',
        keywords: ['pm2.5', 'pm 2.5', 'pm25', 'fine particulate', 'particulate matter', 'fine particles', 'what does pm2.5 mean', 'what is pm2.5'],
        title: 'What is PM2.5?',
        responseHtml: `
            <p><strong>PM2.5</strong> refers to atmospheric <strong>Fine Particulate Matter</strong> with an aerodynamic diameter of <strong>2.5 micrometers or smaller</strong> — roughly 30 times thinner than a single strand of human hair.</p>
            <p><strong>Why PM2.5 is especially hazardous:</strong></p>
            <ul>
                <li>Because they are microscopic, PM2.5 particles bypass the body's natural nasal filters and penetrate deeply into lung alveoli, entering the bloodstream.</li>
                <li>Common urban sources include automobile exhaust, diesel engines, industrial combustion, construction dust, and biomass burning.</li>
                <li>Recommended health limits: WHO 24-hour guideline is <strong>15 µg/m³</strong> (national standard is typically 30–60 µg/m³).</li>
            </ul>
        `
    },
    {
        topic: 'protection',
        keywords: ['protect', 'protection', 'precautions', 'prevent', 'mask', 'safe', 'safety', 'how can i protect', 'how to protect', 'protect myself'],
        title: 'How can I protect myself from air pollution?',
        responseHtml: `
            <p>Here are effective, evidence-based measures to safeguard your respiratory and cardiovascular health:</p>
            <ul>
                <li><strong>Monitor Real-Time AQI</strong>: Check our Dashboard before planning outdoor runs, sports, or children's playground activities.</li>
                <li><strong>Wear N95/FFP2 Respirators</strong>: Standard cloth or surgical masks do not block fine PM2.5 particulates. Certified N95 masks filter out at least 95% of airborne particles.</li>
                <li><strong>Use Indoor HEPA Air Purifiers</strong>: Run True HEPA purifiers indoors, especially in bedrooms while sleeping.</li>
                <li><strong>Seal Windows During Rush Hours</strong>: Keep windows shut during morning and evening rush hours when vehicular exhaust peaks.</li>
                <li><strong>Stay Hydrated & Eat Antioxidant Foods</strong>: Drinking water and consuming foods rich in vitamins C and E helps combat oxidative stress from inhaled pollutants.</li>
            </ul>
        `
    },
    {
        topic: 'poor_quality',
        keywords: ['poor', 'poor air', 'poor air quality', 'bad air', 'what does poor air quality mean', 'poor aqi', 'meaning of poor air'],
        title: 'What does poor air quality mean?',
        responseHtml: `
            <p><strong>Poor Air Quality (AQI 201 – 300)</strong> indicates significant air pollution concentration that produces noticeable health consequences across the community.</p>
            <p><strong>Key health effects and immediate recommendations:</strong></p>
            <ul>
                <li><strong>General Population</strong>: Healthy individuals may experience throat scratchiness, coughing, eye irritation, and mild shortness of breath during extended outdoor exercise.</li>
                <li><strong>High-Risk Groups</strong>: Elderly individuals, young children, and people with asthma or coronary disease are at serious risk of acute symptom aggravation.</li>
                <li><strong>Immediate Precautions</strong>: Cancel outdoor endurance sports, wear N95 masks if travelling outside, keep indoor spaces closed, and recirculate car air conditioning.</li>
            </ul>
        `
    }
];

const DEFAULT_FALLBACK_RESPONSE = `
    <p>Thank you for your question! As a <strong>Demo Environmental Assistant</strong>, I currently have built-in educational guides for:</p>
    <ul>
        <li><strong>What is AQI?</strong></li>
        <li><strong>What is PM2.5?</strong></li>
        <li><strong>How can I protect myself from air pollution?</strong></li>
        <li><strong>What does poor air quality mean?</strong></li>
    </ul>
    <p>Full natural language AI responses will be connected through our secure backend when live LLM services are integrated. Please feel free to try asking one of the topics above!</p>
`;

/**
 * Initializes the AI Assistant Chat Interface.
 */
function initChatAssistant() {
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');
    const promptButtons = document.querySelectorAll('.suggested-prompts-container .prompt-btn');

    if (!chatForm || !chatInput || !chatMessages) return;

    /**
     * Formats current time for timestamps.
     */
    function getMessageTimestamp() {
        const now = new Date();
        return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    /**
     * Appends a user message bubble to the chat container.
     */
    function appendUserMessage(text) {
        const row = document.createElement('div');
        row.className = 'chat-bubble-row user-row';

        const safeText = document.createElement('div');
        safeText.textContent = text;

        row.innerHTML = `
            <div class="bubble-avatar user-avatar" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                </svg>
            </div>
            <div class="chat-bubble user-bubble">
                <p>${safeText.innerHTML}</p>
                <span class="bubble-timestamp">You • ${getMessageTimestamp()}</span>
            </div>
        `;

        chatMessages.appendChild(row);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    /**
     * Shows a temporary typing indicator.
     */
    function showTypingIndicator() {
        const row = document.createElement('div');
        row.id = 'chat-typing-indicator';
        row.className = 'chat-bubble-row assistant-row chat-typing-row';
        row.innerHTML = `
            <div class="bubble-avatar" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/>
                    <path d="M9.6 4.6A2 2 0 1 1 11 8H2"/>
                </svg>
            </div>
            <div class="typing-dots" aria-label="Assistant is preparing response">
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
            </div>
        `;

        chatMessages.appendChild(row);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    /**
     * Removes the typing indicator.
     */
    function removeTypingIndicator() {
        const indicator = document.getElementById('chat-typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    /**
     * Appends an assistant response bubble to the chat container.
     */
    function appendAssistantMessage(htmlContent, modelName = 'Gemini AI') {
        removeTypingIndicator();

        const row = document.createElement('div');
        row.className = 'chat-bubble-row assistant-row';
        row.innerHTML = `
            <div class="bubble-avatar" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
                </svg>
            </div>
            <div class="chat-bubble assistant-bubble">
                ${htmlContent}
                <span class="bubble-timestamp">Gemini AI (${escapeHtml(modelName)}) • ${getMessageTimestamp()}</span>
            </div>
        `;

        chatMessages.appendChild(row);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    /**
     * Appends an error message bubble to the chat container.
     */
    function appendAssistantErrorMessage(errorMessage) {
        removeTypingIndicator();

        const row = document.createElement('div');
        row.className = 'chat-bubble-row assistant-row';
        row.innerHTML = `
            <div class="bubble-avatar" style="background: #fee2e2; color: #dc2626;" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
            </div>
            <div class="chat-bubble assistant-bubble is-error">
                <p><strong>AI Assistant Notice:</strong></p>
                <p style="font-size: 0.92rem; color: #991b1b; margin-bottom: 0;">${escapeHtml(errorMessage)}</p>
                <span class="bubble-timestamp" style="color: #b91c1c;">System Notice • ${getMessageTimestamp()}</span>
            </div>
        `;

        chatMessages.appendChild(row);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    /**
     * Dispatches a user chat message to Gemini AI backend.
     */
    async function handleChatMessage(rawText) {
        const trimmed = rawText ? rawText.trim() : '';
        if (!trimmed) return;

        // 1. Display User Message
        appendUserMessage(trimmed);

        // 2. Clear Input & Disable while request is pending
        chatInput.value = '';
        chatInput.disabled = true;
        const sendBtn = document.getElementById('chat-send-btn');
        if (sendBtn) sendBtn.disabled = true;

        // 3. Show typing indicator
        showTypingIndicator();

        // 4. Build Environmental Context (Actual Telemetry When Available)
        let context = null;
        if (activeLiveTelemetry) {
            context = {
                city: activeLiveTelemetry.city,
                country: activeLiveTelemetry.country,
                us_aqi: activeLiveTelemetry.us_aqi,
                us_aqi_category: activeLiveTelemetry.us_aqi_category,
                european_aqi: activeLiveTelemetry.european_aqi,
                european_aqi_category: activeLiveTelemetry.european_aqi_category,
                pm2_5: activeLiveTelemetry.pm2_5,
                pm10: activeLiveTelemetry.pm10,
                temperature: activeLiveTelemetry.temperature,
                temperature_unit: activeLiveTelemetry.temperature_unit,
                relative_humidity: activeLiveTelemetry.relative_humidity,
                wind_speed: activeLiveTelemetry.wind_speed,
                wind_speed_unit: activeLiveTelemetry.wind_speed_unit,
                weather_condition: activeLiveTelemetry.weather_condition,
                telemetry_nature: "Open-Meteo Modelled Environmental Telemetry (Not Ground Sensor)"
            };
        } else {
            context = {
                selected_location: currentSelectedCity,
                telemetry_status: "No live telemetry loaded yet - user is exploring dashboard controls"
            };
        }

        // 5. Query Gemini AI Backend
        try {
            const aiData = await fetchGeminiAIChat(trimmed, context);
            const formattedReply = formatMarkdownReport(aiData.reply);
            appendAssistantMessage(formattedReply, aiData.model || 'Gemini AI');
        } catch (err) {
            appendAssistantErrorMessage(err.message || 'Unable to connect to Gemini AI.');
        } finally {
            chatInput.disabled = false;
            if (sendBtn) sendBtn.disabled = false;
            chatInput.focus();
        }
    }

    // Submit handler for chat input form
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleChatMessage(chatInput.value);
    });

    // Suggested question buttons click handlers
    promptButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const question = btn.getAttribute('data-question') || btn.textContent.trim();
            handleChatMessage(question);
        });
    });
}

/**
 * Future Backend AI Integration Hook
 * Once a backend server and LLM endpoint (Gemini API, OpenAI, Anthropic) are wired,
 * this function will send the user's prompt to the backend and return the generative answer.
 * 
 * @param {string} userPrompt - The user question
 * @param {object} context - Current environmental context (city, AQI, condition)
 */
async function queryBackendAI(userPrompt, context = {}) {
    // In production, this will perform:
    // const response = await fetch('/api/chat', {
    //     method: 'POST',
    //     headers: { 'Content-Type': 'application/json' },
    //     body: JSON.stringify({
    //         prompt: userPrompt,
    //         city: context.city || currentSelectedCity,
    //         aqi: context.aqi || currentDemoAQI,
    //         weather: context.weather || currentActiveCondition
    //     })
    // });
    // const data = await response.json();
    // return data.reply;
    console.info(`[Backend AI Hook Ready] Query ready for routing: "${userPrompt}"`);
}

/**
 * ==========================================================================
 * Interactive Pollution Map System (Leaflet.js & OpenStreetMap)
 * ==========================================================================
 */

/**
 * Matches a user search query against known demo monitoring stations or global cities.
 * Supports exact name matching, city matching, substring containment, and keyword tokens.
 * 
 * @param {string} query - The search string
 * @returns {object|null} The matched station object or null if not found
 */
function findMapStationMatch(query) {
    if (!query) return null;
    const q = query.toLowerCase().trim();

    // 1. Direct ID match
    let match = SAMPLE_MAP_STATIONS.find(s => s.id === q);
    if (match) return match;

    // 2. Exact station name match
    match = SAMPLE_MAP_STATIONS.find(s => s.name.toLowerCase() === q);
    if (match) return match;

    // 3. Exact city name match
    match = SAMPLE_MAP_STATIONS.find(s => s.city.toLowerCase() === q);
    if (match) return match;

    // 4. Substring match in station name or city
    match = SAMPLE_MAP_STATIONS.find(s =>
        s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q)
    );
    if (match) return match;

    // 5. Token keyword matching for multi-word queries (e.g., "central", "botanical", "industrial")
    const words = q.split(/\s+/).filter(w => w.length >= 3);
    if (words.length > 0) {
        match = SAMPLE_MAP_STATIONS.find(s => {
            const sName = s.name.toLowerCase();
            const sCity = s.city.toLowerCase();
            return words.some(w => sName.includes(w) || sCity.includes(w));
        });
    }

    return match || null;
}

/**
 * Smoothly navigates the Leaflet map to a designated station and opens its popup.
 * 
 * @param {object} station - Station object with lat, lng, and id
 */
function focusMapOnStation(station) {
    if (!leafletMapInstance || !station) return;

    // Smooth aerial camera flight to coordinates
    leafletMapInstance.flyTo([station.lat, station.lng], 13, {
        duration: 1.2,
        easeLinearity: 0.25
    });

    // Automatically trigger marker popup after flight begins
    if (stationMarkers[station.id]) {
        setTimeout(() => {
            stationMarkers[station.id].openPopup();
        }, 550);
    }
}

/**
 * Initializes the Leaflet interactive map with OpenStreetMap tiles, custom color-coded
 * pollution markers, rich informative popups, zoom controls, and resize listeners.
 */
function initPollutionMap() {
    const mapContainer = document.getElementById('pollution-leaflet-map');
    if (!mapContainer) return;

    // Graceful offline / fallback handler
    if (typeof L === 'undefined') {
        console.warn('[Leaflet] Leaflet library is not available. Check internet connection for CDN assets.');
        mapContainer.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; padding: 2rem; text-align: center; color: var(--text-secondary); background: #f8fafc;">
                <p><strong>Interactive Map Telemetry (OpenStreetMap)</strong></p>
                <p style="font-size: 0.85rem; max-width: 420px; margin-top: 0.5rem;">
                    Map layer is attempting to connect to OpenStreetMap tile servers. If running in an offline environment, please verify your internet connection.
                </p>
            </div>
        `;
        return;
    }

    try {
        // 1. Initialize Map Instance centered on initial urban cluster
        leafletMapInstance = L.map('pollution-leaflet-map', {
            center: [28.6139, 77.2090],
            zoom: 11,
            zoomControl: true,
            scrollWheelZoom: false // prevents accidental scroll trap when scrolling page
        });

        // Enable scroll wheel zoom on active click or focus
        leafletMapInstance.on('focus', () => { leafletMapInstance.scrollWheelZoom.enable(); });
        leafletMapInstance.on('click', () => { leafletMapInstance.scrollWheelZoom.enable(); });

        // 2. OpenStreetMap Tile Layer with required attribution
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
        }).addTo(leafletMapInstance);

        // 3. Helper: Generates custom DOM marker icon with color wave pulse
        function createCustomMarkerIcon(color) {
            return L.divIcon({
                className: 'custom-leaflet-marker',
                html: `
                    <div class="custom-marker-pin marker-color-${color}" aria-label="Pollution marker category ${color}">
                        <span class="custom-marker-pulse"></span>
                        <span class="custom-marker-dot"></span>
                    </div>
                `,
                iconSize: [30, 30],
                iconAnchor: [15, 15],
                popupAnchor: [0, -16]
            });
        }

        // 4. Helper: Builds rich, accessible popup card content
        function buildPopupContent(station) {
            const badgeClass = station.color === 'green' ? 'tag-green' :
                               station.color === 'yellow' ? 'tag-yellow' :
                               station.color === 'orange' ? 'tag-orange' : 'tag-red';

            return `
                <div class="map-popup-card">
                    <div class="map-popup-header">
                        <span class="map-popup-title">${station.name}</span>
                        <span class="map-popup-demo-pill">Demo Data</span>
                    </div>
                    <div class="map-popup-aqi-row">
                        <span class="map-popup-aqi-badge ${badgeClass}">
                            AQI ${station.aqi} • ${station.category}
                        </span>
                    </div>
                    <div class="map-popup-metrics">
                        <span>PM2.5: <strong>${station.pm25} µg/m³</strong></span>
                        <span>PM10: <strong>${station.pm10} µg/m³</strong></span>
                    </div>
                    <div class="map-popup-tip">
                        ${station.recommendation}
                    </div>
                    <button type="button" class="map-popup-select-btn" onclick="selectMapStation('${station.id}')">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        Sync with Dashboard
                    </button>
                </div>
            `;
        }

        // 5. Populate Markers for all sample stations
        SAMPLE_MAP_STATIONS.forEach(station => {
            const icon = createCustomMarkerIcon(station.color);
            const marker = L.marker([station.lat, station.lng], {
                icon: icon,
                title: `${station.name} (AQI ${station.aqi} - ${station.category}) [Demo Data]`
            }).addTo(leafletMapInstance);

            marker.bindPopup(buildPopupContent(station), {
                closeButton: true,
                autoClose: false,
                closeOnClick: false,
                offset: [0, -4]
            });

            // Store marker in registry for programmatic access
            stationMarkers[station.id] = marker;
        });

        // 6. Global action bound to popup button: Syncs station with Dashboard & Weather
        window.selectMapStation = function(stationId) {
            const station = SAMPLE_MAP_STATIONS.find(s => s.id === stationId);
            if (!station) return;

            if (typeof window.appUpdateSelectedCity === 'function') {
                window.appUpdateSelectedCity(station.name, 'map');
            }
            updateDashboardAQI(station.aqi, { pm25: station.pm25, pm10: station.pm10 });
            updateWeatherDashboard(station.weather, station.name);

            // Smoothly scroll user up to the Dashboard overview
            const dashboardSection = document.getElementById('dashboard');
            if (dashboardSection) {
                scrollToTargetElement(dashboardSection);
            }
        };

        // 7. Dynamic Viewport Invalidation (ensures zero grey tiles on window resizing, orientation, or tab switching)
        window.addEventListener('resize', () => {
            if (leafletMapInstance) {
                leafletMapInstance.invalidateSize();
            }
        });

        window.addEventListener('orientationchange', () => {
            setTimeout(() => {
                if (leafletMapInstance) {
                    leafletMapInstance.invalidateSize();
                }
            }, 250);
        });

        // Delayed initial invalidation for smooth rendering after DOM paint
        setTimeout(() => {
            if (leafletMapInstance) {
                leafletMapInstance.invalidateSize();
            }
        }, 350);

    } catch (err) {
        console.error('[Leaflet Initialization Exception]', err);
    }
}

/**
 * ==========================================================================
 * FAMILY AIR SAFETY ADVISOR MODULE
 * Functional Travel Profile Form & Family Health Advisory Generator
 * ==========================================================================
 */

/**
 * Initializes the Family Air Safety Advisor form and report generator.
 */
function initFamilyAirSafetyAdvisor() {
    const section = document.getElementById('family-air-safety');
    if (!section) return;

    // Form Input Elements
    const travelForm = document.getElementById('fas-travel-form');
    const cityInput = document.getElementById('fas-city-input');
    const countrySelect = document.getElementById('fas-country-select');
    const monthSelect = document.getElementById('fas-month-select');
    const durationSelect = document.getElementById('fas-duration-select');
    const membersInput = document.getElementById('fas-members-count');

    // Action Buttons
    const generateBtn = document.getElementById('fas-generate-report-btn') || document.getElementById('fas-analyze-btn');
    const resetBtn = document.getElementById('fas-reset-form-btn');
    const wholeFamilyBtn = document.getElementById('fas-btn-whole-family');
    const clearGroupsBtn = document.getElementById('fas-btn-clear-groups');

    // Feedback & Results Containers
    const feedbackBox = document.getElementById('fas-form-feedback');
    const resultsContainer = document.getElementById('fas-results-container');

    // Age Group Checkboxes and Cards
    const ageCards = document.querySelectorAll('.fas-age-card');
    const checkboxes = document.querySelectorAll('.fas-checkbox');
    const chkChildren = document.getElementById('fas-check-children');
    const chkAdults = document.getElementById('fas-check-adults');
    const chkSeniors = document.getElementById('fas-check-seniors');
    const chkSensitivities = document.getElementById('fas-check-sensitivities');

    /**
     * Synchronizes visual card state with checkbox checked status.
     */
    function syncAgeCardStates() {
        ageCards.forEach(card => {
            const checkbox = card.querySelector('.fas-checkbox');
            if (checkbox && checkbox.checked) {
                card.classList.add('is-selected');
            } else {
                card.classList.remove('is-selected');
            }
        });
    }

    // Toggle card selection when user clicks anywhere on the age card
    ageCards.forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.target.tagName.toLowerCase() !== 'input') {
                const cb = card.querySelector('.fas-checkbox');
                if (cb) {
                    cb.checked = !cb.checked;
                    syncAgeCardStates();
                    clearValidationError();
                }
            }
        });
    });

    checkboxes.forEach(cb => {
        cb.addEventListener('change', () => {
            syncAgeCardStates();
            clearValidationError();
        });
    });

    // "Whole Family" quick-action button: selects Children, Adults, Senior Citizens
    if (wholeFamilyBtn) {
        wholeFamilyBtn.addEventListener('click', () => {
            checkboxes.forEach(cb => {
                cb.checked = true;
            });
            syncAgeCardStates();
            clearValidationError();
        });
    }

    // "Clear" quick-action button: unchecks all age groups
    if (clearGroupsBtn) {
        clearGroupsBtn.addEventListener('click', () => {
            checkboxes.forEach(cb => {
                cb.checked = false;
            });
            syncAgeCardStates();
        });
    }

    // Quick-pick popular destination chips
    const quickChips = document.querySelectorAll('.quick-chip');
    quickChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const city = chip.getAttribute('data-city');
            const country = chip.getAttribute('data-country');
            if (cityInput) {
                cityInput.value = city;
                cityInput.classList.remove('input-has-error');
            }
            if (countrySelect && country) {
                let found = false;
                for (let i = 0; i < countrySelect.options.length; i++) {
                    if (countrySelect.options[i].value === country) {
                        countrySelect.selectedIndex = i;
                        found = true;
                        break;
                    }
                }
                if (!found) countrySelect.value = '';
                countrySelect.classList.remove('input-has-error');
            }
            clearValidationError();
        });
    });

    /**
     * Clears validation feedback messages and input error highlights
     */
    function clearValidationError() {
        if (feedbackBox) {
            feedbackBox.className = 'search-feedback';
            feedbackBox.innerHTML = '';
        }
        if (cityInput) cityInput.classList.remove('input-has-error');
        if (monthSelect) monthSelect.classList.remove('input-has-error');
        if (durationSelect) durationSelect.classList.remove('input-has-error');
        if (travelForm) travelForm.classList.remove('input-has-error');
    }

    // Clear validation error on user input
    if (cityInput) cityInput.addEventListener('input', clearValidationError);
    if (monthSelect) monthSelect.addEventListener('change', clearValidationError);
    if (durationSelect) durationSelect.addEventListener('change', clearValidationError);

    /**
     * Displays form validation error or success feedback
     */
    function showFeedback(type, messageHtml) {
        if (!feedbackBox) return;

        feedbackBox.className = `search-feedback visible ${type === 'error' ? 'is-error' : 'is-success'}`;
        const iconSvg = type === 'error'
            ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                 <circle cx="12" cy="12" r="10"/>
                 <line x1="12" y1="8" x2="12" y2="12"/>
                 <line x1="12" y1="16" x2="12.01" y2="16"/>
               </svg>`
            : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                 <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                 <polyline points="22 4 12 14.01 9 11.01"/>
               </svg>`;

        feedbackBox.innerHTML = `${iconSvg}<div>${messageHtml}</div>`;
        feedbackBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    /**
     * Validates form inputs:
     * 1. Destination is required.
     * 2. At least one family age group must be selected.
     * 3. Travel month and duration must be selected.
     */
    function validateForm() {
        clearValidationError();

        const destination = cityInput ? cityInput.value.trim() : '';
        const country = countrySelect ? countrySelect.value.trim() : '';
        const month = monthSelect ? monthSelect.value.trim() : '';
        const duration = durationSelect ? durationSelect.value.trim() : '';
        const members = membersInput ? parseInt(membersInput.value, 10) || 1 : 1;

        // 1. Destination is required
        if (!destination) {
            if (cityInput) {
                cityInput.classList.add('input-has-error');
                cityInput.focus();
            }
            showFeedback('error', '<strong>Destination Required:</strong> Please enter a destination city or location.');
            return null;
        }

        if (destination.length < 2) {
            if (cityInput) {
                cityInput.classList.add('input-has-error');
                cityInput.focus();
            }
            showFeedback('error', '<strong>Invalid Destination:</strong> Please enter a recognizable location name (at least 2 characters).');
            return null;
        }

        // 2. Travel Month must be selected
        if (!month) {
            if (monthSelect) {
                monthSelect.classList.add('input-has-error');
                monthSelect.focus();
            }
            showFeedback('error', '<strong>Travel Month Required:</strong> Please select your intended travel month.');
            return null;
        }

        // 3. Travel Duration must be selected
        if (!duration) {
            if (durationSelect) {
                durationSelect.classList.add('input-has-error');
                durationSelect.focus();
            }
            showFeedback('error', '<strong>Travel Duration Required:</strong> Please select the travel duration.');
            return null;
        }

        // 4. At least one family age group must be selected
        const selectedGroups = [];
        if (chkChildren && chkChildren.checked) selectedGroups.push('children');
        if (chkAdults && chkAdults.checked) selectedGroups.push('adults');
        if (chkSeniors && chkSeniors.checked) selectedGroups.push('seniors');
        if (chkSensitivities && chkSensitivities.checked) selectedGroups.push('sensitivities');

        if (selectedGroups.length === 0) {
            showFeedback('error', '<strong>Family Age Group Required:</strong> Please select at least one family age group (Children, Adults, or Senior Citizens).');
            return null;
        }

        return {
            destination,
            country,
            month,
            duration,
            members,
            selectedGroups
        };
    }

    /**
     * Generates and displays the Family Air Safety Advisory Report powered by Gemini AI.
     */
    async function handleGenerateReport() {
        const formData = validateForm();
        if (!formData) return;

        // Clear any previous error feedback
        clearValidationError();

        const btnTextEl = document.getElementById('fas-btn-text');
        const origBtnText = btnTextEl ? btnTextEl.textContent : 'Generate Family Air Safety Report';

        // Set Loading state on Action Button
        if (generateBtn) generateBtn.disabled = true;
        if (btnTextEl) btnTextEl.textContent = 'Generating AI Advisory...';

        const fullLocationDisplay = formData.country && formData.country !== 'auto'
            ? `${formData.destination}, ${formData.country}`
            : formData.destination;

        const groupLabelsMap = {
            children: 'Children (0–17 yrs)',
            adults: 'Adults (18–59 yrs)',
            seniors: 'Senior Citizens (60+ yrs)',
            sensitivities: 'Sensitivities & Asthma'
        };
        const selectedGroupLabels = formData.selectedGroups.map(g => groupLabelsMap[g] || g);

        // Render Loading Card in Results Container
        if (resultsContainer) {
            resultsContainer.innerHTML = `
                <div class="fas-loading-card">
                    <div class="fas-loading-spinner" aria-hidden="true"></div>
                    <h4 class="fas-loading-title">Consulting Google Gemini AI & Environmental Services...</h4>
                    <p class="fas-loading-desc">
                        Analyzing destination air quality, seasonal patterns, and family safety guidelines for <strong>${escapeHtml(fullLocationDisplay)}</strong> in <strong>${escapeHtml(formData.month)}</strong>...
                    </p>
                    <div class="fas-loading-subtext">
                        Tailoring guidance for: ${escapeHtml(selectedGroupLabels.join(', '))}
                    </div>
                </div>
            `;
            resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        try {
            // Determine telemetry: check if activeLiveTelemetry matches or fetch for destination
            let telemetry = null;
            const destLower = formData.destination.toLowerCase().trim();
            if (activeLiveTelemetry && activeLiveTelemetry.city &&
                (destLower.includes(activeLiveTelemetry.city.toLowerCase().trim()) ||
                 activeLiveTelemetry.city.toLowerCase().trim().includes(destLower))) {
                telemetry = activeLiveTelemetry;
            } else {
                try {
                    const geo = await fetchCityGeocode(formData.destination, 1);
                    if (geo && geo.results && geo.results.length > 0) {
                        const cityData = geo.results[0];
                        const [weatherData, aqiData] = await Promise.allSettled([
                            fetchCityWeather(cityData.latitude, cityData.longitude),
                            fetchCityAirQuality(cityData.latitude, cityData.longitude)
                        ]);
                        const w = weatherData.status === 'fulfilled' ? weatherData.value : null;
                        const a = aqiData.status === 'fulfilled' ? aqiData.value : null;
                        if (w || a) {
                            telemetry = {
                                city: cityData.name,
                                country: cityData.country || formData.country || '',
                                latitude: cityData.latitude,
                                longitude: cityData.longitude,
                                us_aqi: a?.us_aqi ?? null,
                                us_aqi_category: a?.us_aqi_category ?? null,
                                european_aqi: a?.european_aqi ?? null,
                                european_aqi_category: a?.european_aqi_category ?? null,
                                pm2_5: a?.pm2_5 ?? null,
                                pm10: a?.pm10 ?? null,
                                nitrogen_dioxide: a?.no2 ?? null,
                                sulphur_dioxide: a?.so2 ?? null,
                                ozone: a?.ozone ?? null,
                                temperature: w?.temperature ?? null,
                                temperature_unit: w?.temperature_unit ?? '°C',
                                relative_humidity: w?.relative_humidity ?? null,
                                wind_speed: w?.wind_speed ?? null,
                                wind_speed_unit: w?.wind_speed_unit ?? 'km/h',
                                weather_condition: w?.weather_condition ?? null
                            };
                        }
                    }
                } catch (geoErr) {
                    console.warn("Could not fetch live telemetry for destination:", geoErr);
                }
            }

            // Prepare Environmental Context Payload for backend /ai/chat
            const context = {
                city: formData.destination,
                country: formData.country || (telemetry ? telemetry.country : null),
                travel_month: formData.month,
                travel_duration: formData.duration,
                family_members: selectedGroupLabels,
                us_aqi: telemetry?.us_aqi ?? null,
                us_aqi_category: telemetry?.us_aqi_category ?? null,
                european_aqi: telemetry?.european_aqi ?? null,
                european_aqi_category: telemetry?.european_aqi_category ?? null,
                pm2_5: telemetry?.pm2_5 ?? null,
                pm10: telemetry?.pm10 ?? null,
                nitrogen_dioxide: telemetry?.nitrogen_dioxide ?? null,
                sulphur_dioxide: telemetry?.sulphur_dioxide ?? null,
                ozone: telemetry?.ozone ?? null,
                temperature: telemetry?.temperature ?? null,
                temperature_unit: telemetry?.temperature_unit ?? '°C',
                relative_humidity: telemetry?.relative_humidity ?? null,
                wind_speed: telemetry?.wind_speed ?? null,
                wind_speed_unit: telemetry?.wind_speed_unit ?? 'km/h',
                weather_condition: telemetry?.weather_condition ?? null,
                telemetry_nature: telemetry ? "Open-Meteo Modelled Environmental Telemetry (Not Ground Sensor)" : "Data Not Available"
            };

            const promptMessage = `Generate an in-depth, age-aware family air safety and travel health advisory for our upcoming trip to ${fullLocationDisplay} in ${formData.month} for a duration of ${formData.duration}. Traveling party: ${formData.members} traveler(s) including: ${selectedGroupLabels.join(', ')}. Please provide distinct, structured precautions for our traveling age groups (children, adults, and senior citizens), optimal times of day for outdoor outings, practical protective precautions, and clear guidance based on available environmental conditions.`;

            // Query Gemini AI via FastAPI backend
            const aiResult = await fetchGeminiAIChat(promptMessage, context);

            // Render the Full Report with Gemini AI Advisory
            renderFamilyAirSafetyReport(resultsContainer, formData, telemetry, aiResult);

            // Smoothly scroll down to the generated report
            if (resultsContainer) {
                setTimeout(() => {
                    resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 100);
            }
        } catch (err) {
            console.error("Failed to generate Family Air Safety Report:", err);
            if (resultsContainer) {
                resultsContainer.innerHTML = `
                    <div class="fas-loading-card" style="border-color: #fca5a5; background: #fff5f5; text-align: center; padding: 2.5rem 1.5rem;">
                        <div style="width: 52px; height: 52px; border-radius: 50%; background: #fee2e2; color: #dc2626; display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem;">
                            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="10"/>
                                <line x1="12" y1="8" x2="12" y2="12"/>
                                <line x1="12" y1="16" x2="12.01" y2="16"/>
                            </svg>
                        </div>
                        <h4 class="fas-loading-title" style="color: #991b1b;">Unable to Generate Gemini AI Advisory</h4>
                        <p class="fas-loading-desc" style="color: #7f1d1d; max-width: 580px; margin: 0.5rem auto 1.25rem;">
                            ${escapeHtml(err.message || 'An error occurred while communicating with the Gemini AI service.')}
                        </p>
                        <div style="display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap;">
                            <button type="button" class="btn btn-primary" id="fas-retry-btn">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                                    <path d="M3 3v5h5"/>
                                </svg>
                                <span>Retry Report Generation</span>
                            </button>
                        </div>
                    </div>
                `;
                const retryBtn = document.getElementById('fas-retry-btn');
                if (retryBtn) {
                    retryBtn.addEventListener('click', handleGenerateReport);
                }
            }
        } finally {
            if (generateBtn) generateBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = origBtnText;
        }
    }

    // Attach click listener to Generate button
    if (generateBtn) {
        generateBtn.addEventListener('click', handleGenerateReport);
    }

    // Attach submit listener to travel form
    if (travelForm) {
        travelForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleGenerateReport();
        });
    }

    // Reset Form button
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (cityInput) cityInput.value = '';
            if (countrySelect) countrySelect.value = '';
            if (monthSelect) monthSelect.value = '';
            if (durationSelect) durationSelect.value = '';
            if (membersInput) membersInput.value = '3';
            checkboxes.forEach(cb => cb.checked = false);
            syncAgeCardStates();
            clearValidationError();
            if (resultsContainer) resultsContainer.innerHTML = '';
        });
    }

    // Initialize initial checkbox styling states
    syncAgeCardStates();
}

/**
 * Builds the Family Air Safety Report HTML featuring:
 * - Selected destination, family groups, month, and duration summary
 * - Open-Meteo live telemetry banner (accurately described as modelled data)
 * - Official Google Gemini AI Family Travel Health Advisory Card
 * - Age-aware guidance cards (Children, Adults, Senior Citizens, Sensitivities)
 * - Medical boundaries disclaimer (no medical diagnosis, physician consultation recommended)
 * - Official Report print / export button
 */
function renderFamilyAirSafetyReport(container, data, telemetry, aiResult) {
    if (!container) return;

    const { destination, country, month, duration, members, selectedGroups } = data;

    const hasChildren = selectedGroups.includes('children');
    const hasAdults = selectedGroups.includes('adults');
    const hasSeniors = selectedGroups.includes('seniors');
    const hasSensitivities = selectedGroups.includes('sensitivities');

    // Build selected group chips
    const groupChipsHtml = [];
    if (hasChildren) {
        groupChipsHtml.push('<span class="group-pill-tag" style="background:#e0f2fe; color:#0369a1; border-color:#7dd3fc;">Children (0–17 yrs)</span>');
    }
    if (hasAdults) {
        groupChipsHtml.push('<span class="group-pill-tag" style="background:#ecfdf5; color:#065f46; border-color:#a7f3d0;">Adults (18–59 yrs)</span>');
    }
    if (hasSeniors) {
        groupChipsHtml.push('<span class="group-pill-tag" style="background:#fef3c7; color:#92400e; border-color:#fde68a;">Senior Citizens (60+ yrs)</span>');
    }
    if (hasSensitivities) {
        groupChipsHtml.push('<span class="group-pill-tag" style="background:#fee2e2; color:#991b1b; border-color:#fca5a5;">Sensitivities & Asthma</span>');
    }

    const fullLocationDisplay = country && country !== 'auto' 
        ? `${destination}, ${country}` 
        : destination;

    // Build Telemetry Banner HTML
    let telemetryHtml = '';
    if (telemetry) {
        const aqiTheme = getAQICategoryTheme(telemetry.us_aqi_category, telemetry.us_aqi || 0);
        telemetryHtml = `
            <div class="fas-telemetry-banner">
                <div class="fas-telemetry-top">
                    <div>
                        <div style="font-size: 0.78rem; font-weight: 700; color: #166534; text-transform: uppercase; letter-spacing: 0.04em; display: flex; align-items: center; gap: 0.4rem; margin-bottom: 0.25rem;">
                            <span class="live-dot-sm" style="background: #10b981;"></span>
                            <span>Current Conditions – Open-Meteo</span>
                        </div>
                        <h4 style="font-size: 1.05rem; font-weight: 700; color: #14532d; margin: 0;">
                            Atmospheric & Air Quality Context for ${escapeHtml(telemetry.city || destination)}
                        </h4>
                    </div>
                    <span class="live-tag live-active" style="align-self: flex-start;">
                        <span class="live-dot-sm"></span> Context Fed to Gemini AI
                    </span>
                </div>
                <div class="fas-telemetry-chips-row">
                    ${telemetry.us_aqi !== null ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">US AQI:</span>
                            <span class="status-badge ${aqiTheme.badgeClass}" style="padding: 0.15rem 0.5rem; font-size: 0.75rem;">${telemetry.us_aqi} • ${escapeHtml(telemetry.us_aqi_category || 'Active')}</span>
                        </div>` : ''}
                    ${telemetry.european_aqi !== null ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">European AQI:</span>
                            <strong>${telemetry.european_aqi} (${escapeHtml(telemetry.european_aqi_category || 'EAQI')})</strong>
                        </div>` : ''}
                    ${telemetry.pm2_5 !== null ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">PM2.5:</span>
                            <strong>${telemetry.pm2_5} µg/m³</strong>
                        </div>` : ''}
                    ${telemetry.pm10 !== null ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">PM10:</span>
                            <strong>${telemetry.pm10} µg/m³</strong>
                        </div>` : ''}
                    ${telemetry.temperature !== null ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">Temp:</span>
                            <strong>${telemetry.temperature}${escapeHtml(telemetry.temperature_unit || '°C')}</strong>
                        </div>` : ''}
                    ${telemetry.relative_humidity !== null ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">Humidity:</span>
                            <strong>${telemetry.relative_humidity}%</strong>
                        </div>` : ''}
                    ${telemetry.weather_condition ? `
                        <div class="fas-telemetry-chip">
                            <span style="color: var(--text-muted);">Weather:</span>
                            <strong>${escapeHtml(telemetry.weather_condition)}</strong>
                        </div>` : ''}
                </div>
                <div class="fas-telemetry-disclaimer">
                    <em>Notice:</em> Meteorological and air quality metrics are modelled atmospheric predictions sourced from Open-Meteo APIs (not ground-station sensors). Atmospheric conditions in ${escapeHtml(month)} may differ from current readings.
                </div>
            </div>
        `;
    } else {
        telemetryHtml = `
            <div class="fas-upcoming-notice-card" style="background: #eff6ff; border: 1.5px solid #bfdbfe; border-left: 5px solid var(--primary-blue); border-radius: var(--radius-md); padding: 1.25rem 1.5rem; display: flex; gap: 1.25rem; align-items: flex-start; margin: 1.5rem 0;">
                <div style="width: 42px; height: 42px; border-radius: var(--radius-md); background: #dbeafe; color: var(--primary-blue); display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 0.15rem;">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="2"/>
                        <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>
                    </svg>
                </div>
                <div>
                    <h4 style="font-size: 1.02rem; font-weight: 700; color: #1e3a8a; margin-bottom: 0.25rem;">
                        Environmental Telemetry Notice
                    </h4>
                    <p style="font-size: 0.9rem; color: #1e40af; line-height: 1.5; margin-bottom: 0.4rem;">
                        Live Open-Meteo telemetry was not directly connected for <strong>${escapeHtml(fullLocationDisplay)}</strong>. Gemini AI has formulated baseline preventative health advice and seasonal guidance without synthetic readings.
                    </p>
                    <div style="display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.78rem; font-weight: 600; color: #1e40af; background: #dbeafe; padding: 0.2rem 0.6rem; border-radius: var(--radius-full);">
                        <span class="status-indicator-dot" style="background: #3b82f6;"></span>
                        <span>Baseline Advisory Active — No Fabricated Telemetry</span>
                    </div>
                </div>
            </div>
        `;
    }

    // AI Card HTML
    const aiCardHtml = aiResult && aiResult.reply ? `
        <div class="fas-ai-card">
            <div class="fas-ai-card-header">
                <div class="fas-ai-header-left">
                    <div class="fas-ai-sparkle-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
                        </svg>
                    </div>
                    <div class="fas-ai-title-group">
                        <h4>Google Gemini AI Family Travel Health Advisory</h4>
                        <span>Personalized Travel & Environmental Consultation for ${escapeHtml(fullLocationDisplay)} • ${escapeHtml(month)}</span>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap;">
                    <span class="fas-ai-badge">
                        <span class="live-dot-sm" style="background: #2563eb;"></span>
                        <span>Model: ${escapeHtml(aiResult.model || 'Gemini AI')}</span>
                    </span>
                    <span class="fas-suitability-chip score-good" style="margin: 0;">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>Verified AI Response</span>
                    </span>
                </div>
            </div>

            <!-- Formatted Markdown from Gemini AI -->
            <div class="fas-ai-body">
                ${formatMarkdownReport(aiResult.reply)}
            </div>

            <div style="margin-top: 1.5rem; padding-top: 0.85rem; border-top: 1px dashed #cbd5e1; font-size: 0.78rem; color: #64748b; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
                <span>Powered by Google Gen AI Python SDK • Free Tier</span>
                <span>Generated at ${new Date().toLocaleTimeString()}</span>
            </div>
        </div>
    ` : '';

    container.innerHTML = `
        <!-- Report Header Summary Card -->
        <div class="fas-hero-summary-card">
            <div class="fas-hero-top-row">
                <div class="fas-destination-title-group">
                    <div style="font-size: 0.82rem; font-weight: 700; color: var(--primary-blue); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.25rem;">
                        Official Family Travel Advisory Report
                    </div>
                    <h3>${escapeHtml(fullLocationDisplay)}</h3>
                    <div class="fas-trip-meta-row">
                        <span><strong>Travel Month:</strong> ${escapeHtml(month)}</span>
                        <span class="meta-divider">•</span>
                        <span><strong>Duration:</strong> ${escapeHtml(duration)}</span>
                        <span class="meta-divider">•</span>
                        <span><strong>Traveling Party:</strong> ${members} ${members === 1 ? 'Member' : 'Members'}</span>
                    </div>
                </div>
                <div class="fas-score-badge-box">
                    <span class="fas-suitability-chip score-good">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                            <polyline points="22 4 12 14.01 9 11.01"/>
                        </svg>
                        <span>AI Advisory Ready</span>
                    </span>
                    <span class="fas-score-numeric">Google Gemini AI</span>
                </div>
            </div>

            <div class="fas-selected-groups-row" style="margin-top: 1rem;">
                <span style="font-size: 0.85rem; font-weight: 700; color: var(--text-primary);">Selected Family Age Groups:</span>
                ${groupChipsHtml.join('')}
            </div>
        </div>

        <!-- Environmental Telemetry Context Banner -->
        ${telemetryHtml}

        <!-- Gemini AI Advisory Card -->
        ${aiCardHtml}

        <!-- Separate Age-Based Sections for Children, Adults and Senior Citizens -->
        <div class="fas-advisories-section">
            <div class="fas-section-subheading">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
                <span>Structured Age-Based Precautions & Travel Planning</span>
            </div>
            <p class="fas-section-desc">
                Review targeted safety suggestions organized separately for children, adults, and senior citizens to support family travel planning.
            </p>

            <div class="fas-advisory-cards-grid">
                <!-- 1. Children Section -->
                <div class="fas-advisory-card card-children" style="${!hasChildren ? 'opacity: 0.65;' : ''}">
                    <div class="advisory-card-top">
                        <div class="age-card-icon-box icon-children" style="width: 36px; height: 36px;" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2">
                                <circle cx="12" cy="6" r="4"/>
                                <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>
                                <path d="m9 11 3 3 3-3"/>
                            </svg>
                        </div>
                        <div>
                            <span class="advisory-group-title">Children</span>
                            <span class="advisory-group-bracket">• 0–17 years</span>
                        </div>
                        <span class="group-pill-tag" style="margin-left: auto; ${hasChildren ? 'background:#e0f2fe; color:#0369a1;' : 'background:#f1f5f9; color:#64748b;'}">
                            ${hasChildren ? 'Traveling in Group' : 'Not in this Trip'}
                        </span>
                    </div>
                    <div class="advisory-physio-block">
                        <strong>Physiological Factors:</strong> Children have higher respiratory rates relative to body mass, narrower airways, and developing pulmonary systems. They often spend extended periods in active physical play.
                    </div>
                    <ul class="advisory-guidance-list">
                        <li><strong>Outdoor Play Scheduling:</strong> Plan park outings during morning hours or shaded afternoons when atmospheric dispersion is typically favorable.</li>
                        <li><strong>Hydration Habits:</strong> Encourage regular water intake to maintain protective moisture across mucosal membranes.</li>
                        <li><strong>Hygiene Care:</strong> Practice gentle face and eye rinsing with clean water after outdoor park visits.</li>
                        <li><strong>Sun & Comfort:</strong> Pack breathable clothing and wide-brimmed hats suited for ${escapeHtml(month)}.</li>
                    </ul>
                    <div style="font-size: 0.78rem; color: var(--text-muted); padding-top: 0.5rem; border-top: 1px dashed var(--border-color);">
                        <em>Pediatric Notice:</em> General wellness guidance only. Consult your family pediatrician for personal medical advice.
                    </div>
                </div>

                <!-- 2. Adults Section -->
                <div class="fas-advisory-card card-adults" style="${!hasAdults ? 'opacity: 0.65;' : ''}">
                    <div class="advisory-card-top">
                        <div class="age-card-icon-box icon-adults" style="width: 36px; height: 36px;" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2">
                                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
                                <circle cx="12" cy="7" r="4"/>
                            </svg>
                        </div>
                        <div>
                            <span class="advisory-group-title">Adults</span>
                            <span class="advisory-group-bracket">• 18–59 years</span>
                        </div>
                        <span class="group-pill-tag" style="margin-left: auto; ${hasAdults ? 'background:#ecfdf5; color:#065f46;' : 'background:#f1f5f9; color:#64748b;'}">
                            ${hasAdults ? 'Traveling in Group' : 'Not in this Trip'}
                        </span>
                    </div>
                    <div class="advisory-physio-block">
                        <strong>Physiological Factors:</strong> Adults generally have robust pulmonary baseline capacity, but heavy aerobic exertion during city tours or running draws higher air volumes deep into the lungs.
                    </div>
                    <ul class="advisory-guidance-list">
                        <li><strong>Route Planning:</strong> Choose pedestrian plazas, riverside paths, and urban parks away from dense traffic bottlenecks.</li>
                        <li><strong>Pacing Daily Itineraries:</strong> Alternate brisk walking tours with periodic indoor stops in galleries, cafes, or cultural centers.</li>
                        <li><strong>Exercise Hours:</strong> For morning runs during ${escapeHtml(duration)}, choose early hours before motor vehicle traffic peaks.</li>
                        <li><strong>Eye Protection:</strong> Carry sunglasses on breezy days to shield eyes from airborne dust particles.</li>
                    </ul>
                    <div style="font-size: 0.78rem; color: var(--text-muted); padding-top: 0.5rem; border-top: 1px dashed var(--border-color);">
                        <em>General Advice:</em> General wellness travel tips for adults. Check local municipal air reports upon arrival in ${escapeHtml(destination)}.
                    </div>
                </div>

                <!-- 3. Senior Citizens Section -->
                <div class="fas-advisory-card card-seniors" style="${!hasSeniors ? 'opacity: 0.65;' : ''}">
                    <div class="advisory-card-top">
                        <div class="age-card-icon-box icon-seniors" style="width: 36px; height: 36px;" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2">
                                <circle cx="12" cy="7" r="4"/>
                                <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>
                                <path d="M18 11v10"/>
                            </svg>
                        </div>
                        <div>
                            <span class="advisory-group-title">Senior Citizens</span>
                            <span class="advisory-group-bracket">• 60+ years</span>
                        </div>
                        <span class="group-pill-tag" style="margin-left: auto; ${hasSeniors ? 'background:#fef3c7; color:#92400e;' : 'background:#f1f5f9; color:#64748b;'}">
                            ${hasSeniors ? 'Traveling in Group' : 'Not in this Trip'}
                        </span>
                    </div>
                    <div class="advisory-physio-block">
                        <strong>Physiological Factors:</strong> Senior travelers may have reduced respiratory reserve, stiffer vascular elasticity, or heightened vulnerability to sudden changes in air quality and temperature.
                    </div>
                    <ul class="advisory-guidance-list">
                        <li><strong>Paced Sightseeing:</strong> Build in seated rest breaks every 60–90 minutes while exploring ${escapeHtml(destination)}.</li>
                        <li><strong>Step-Free Transit:</strong> Favor elevator-equipped transit, gentle gradients, and shaded walkways over steep uphill paths.</li>
                        <li><strong>Medication Preparedness:</strong> Keep prescribed daily medicines in carry-on bags along with doctor prescriptions.</li>
                        <li><strong>Comfortable Lodging:</strong> Choose hotels with reliable temperature control and modern mechanical air filtration.</li>
                    </ul>
                    <div style="font-size: 0.78rem; color: var(--text-muted); padding-top: 0.5rem; border-top: 1px dashed var(--border-color);">
                        <em>Medical Disclaimer:</em> General wellness comfort tips. Individuals with cardiovascular or respiratory conditions should consult their physician.
                    </div>
                </div>

                <!-- 4. Environmental Sensitivities -->
                <div class="fas-advisory-card card-sensitive" style="${!hasSensitivities ? 'opacity: 0.65;' : ''}">
                    <div class="advisory-card-top">
                        <div class="age-card-icon-box icon-sensitive" style="width: 36px; height: 36px;" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2">
                                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                                <path d="M12 5v6"/>
                            </svg>
                        </div>
                        <div>
                            <span class="advisory-group-title">Sensitivities & Asthma</span>
                            <span class="advisory-group-bracket">• All Ages</span>
                        </div>
                        <span class="group-pill-tag" style="margin-left: auto; ${hasSensitivities ? 'background:#fee2e2; color:#991b1b;' : 'background:#f1f5f9; color:#64748b;'}">
                            ${hasSensitivities ? 'Traveling in Group' : 'Optional Profile'}
                        </span>
                    </div>
                    <div class="advisory-physio-block">
                        <strong>Physiological Factors:</strong> Individuals with reactive airways or asthma can experience bronchospasms or cough when exposed to particulate matter (PM2.5) or ozone.
                    </div>
                    <ul class="advisory-guidance-list">
                        <li><strong>Inhaler Access:</strong> Keep fast-acting rescue inhalers immediately accessible at all times in daytime bags.</li>
                        <li><strong>Room Selection:</strong> Request smoke-free rooms situated away from street-level traffic exhaust.</li>
                        <li><strong>Protective Masks:</strong> Pack well-fitting particulate masks (N95/FFP2) for use during peak traffic or dusty periods.</li>
                        <li><strong>Clinic Awareness:</strong> Identify nearest urgent care facilities and pharmacies in ${escapeHtml(destination)}.</li>
                    </ul>
                    <div style="font-size: 0.78rem; color: var(--text-muted); padding-top: 0.5rem; border-top: 1px dashed var(--border-color);">
                        <em>Important:</em> General information only. Individuals with asthma must adhere strictly to their personal asthma action plan.
                    </div>
                </div>
            </div>
        </div>

        <!-- Medical & Accuracy Notice -->
        <div style="background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: var(--radius-md); padding: 1.25rem 1.5rem; margin-top: 1.75rem; font-size: 0.82rem; color: #475569; line-height: 1.55;">
            <strong style="color: #1e293b; display: block; margin-bottom: 0.35rem; font-size: 0.88rem;">Important Medical & Environmental Notice:</strong>
            This advisory is prepared for general educational, travel preparation, and atmospheric awareness purposes. Google Gemini AI and Urban Air Quality Assistance do not provide medical diagnoses, treatment plans, or clinical guarantees of safety for any destination. Environmental conditions are subject to rapid shifts. Always consult your family pediatrician or physician regarding personal medical concerns, and check official municipal bulletins during your stay in ${escapeHtml(fullLocationDisplay)}.
        </div>

        <!-- Report Action Bar (Print / PDF Export) -->
        <div class="fas-report-action-banner" style="margin-top: 1.5rem;">
            <div class="report-banner-text">
                <h4>Print or Download Family Air Safety Report</h4>
                <p>Generate an official, publication-ready family advisory summary for your trip to ${escapeHtml(fullLocationDisplay)} in ${escapeHtml(month)}.</p>
            </div>
            <div class="report-banner-actions">
                <button type="button" class="btn-report-print" id="fas-print-report-btn">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2">
                        <polyline points="6 9 6 2 18 2 18 9"/>
                        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                        <rect width="12" height="8" x="6" y="14"/>
                    </svg>
                    <span>Print / Save as PDF</span>
                </button>
            </div>
        </div>
    `;

    // Hook Print button
    const printBtn = document.getElementById('fas-print-report-btn');
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            window.print();
        });
    }
}

