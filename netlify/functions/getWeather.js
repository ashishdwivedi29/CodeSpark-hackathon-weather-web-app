// netlify/functions/getWeather.js
const fetch = require("node-fetch");

exports.handler = async (event) => {
  try {
    const { city, lat, lon, units = "metric" } = event.queryStringParameters;
    const API_KEY = process.env.MY_API_KEY; // Stored securely in Netlify env vars

    if (!API_KEY) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "API key not configured on server" }),
      };
    }

    let weatherUrl, forecastUrl;

    if (city) {
      weatherUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${units}&appid=${API_KEY}`;
      forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=${units}&appid=${API_KEY}`;
    } else if (lat && lon) {
      weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`;
      forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`;
    } else {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing required parameters" }),
      };
    }

    const [weatherRes, forecastRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(forecastUrl),
    ]);

    if (!weatherRes.ok || !forecastRes.ok) {
      throw new Error("Weather API request failed");
    }

    const weatherData = await weatherRes.json();
    const forecastData = await forecastRes.json();

    return {
      statusCode: 200,
      body: JSON.stringify({ weather: weatherData, forecast: forecastData }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
