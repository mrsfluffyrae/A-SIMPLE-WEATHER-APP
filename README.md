# Weather

A weather app built on vanilla JavaScript and the OpenWeatherMap API. A witch illustrates the current conditions, a carry-on list tells you what to bring, and you can pin your current location plus up to 10 other cities.

## Features

- Pin your current location (browser geolocation) and up to 10 other cities, saved in the browser
- Carry-on suggestions from current conditions and the next 12 hours: umbrella, jacket, coat and scarf, snow boots, windbreaker, sunglasses, sunscreen, water bottle, face mask
- Witch illustration that changes with the weather: umbrella when rain is likely, scarf when cold, sunglasses when sunny
- Five-day forecast with rain chance
- Pinned cities refresh every 10 minutes

## Run locally

1. Get a free key at https://home.openweathermap.org/users/sign_up
2. Copy `config.example.js` to `config.js` and paste your key in
3. Serve the folder (browsers block location access on `file://`):

```
npx serve .
```

or

```
python3 -m http.server 8000
```

Open the address it prints (for example `http://localhost:8000`).

New OpenWeatherMap keys can take up to two hours to activate.

## Deploy to Vercel

Add an environment variable named `WEATHER_API_KEY`. `build.js` writes `config.js` from it on each deploy. Geolocation works on the deployed HTTPS URL.

## Files

```
index.html          Page markup
style.css           Styles and design tokens
script.js           Data, carry-on rules, illustrations, pinning
config.example.js   Template for config.js
build.js            Generates config.js from WEATHER_API_KEY
vercel.json         Vercel build settings
```
