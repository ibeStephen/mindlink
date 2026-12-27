# MindLink

An AI companion for mental wellness, built by [Stephen Kimanzi](https://github.com/ibeStephen).

MindLink is a mental wellness platform that combines a cross-platform mobile app with an AI companion, designed to make everyday emotional support easier to reach. It is a solo-founder project: product, mobile app, API and database design are all built and maintained by one developer.

> **Status:** In active development. This repository contains the Expo mobile client (10 screens: welcome, onboarding, home, Mia chat, sleep, journal, mood, medication, profile and login). The Node.js/Express API lives in a separate private repository.

## What MindLink is

- A React Native / Expo mobile app for iOS, Android and web
- An AI companion experience powered by OpenAI GPT-4o
- A Node.js / Express API backed by MongoDB Atlas
- Secure authentication using JWT access tokens with refresh-token rotation

## Tech stack

**Mobile client (this repo)**
- React Native with Expo and React Navigation
- TypeScript
- AsyncStorage, Expo Notifications and Gesture Handler

**Platform**
- Node.js and Express REST API
- MongoDB Atlas
- JWT authentication with refresh-token rotation
- OpenAI GPT-4o integration

## Project structure

```text
App.tsx        App entry point
src/
  screens/     Welcome, onboarding, home, chat, sleep, journal, mood, medication, profile, login
  navigation/  React Navigation setup
  components/  Reusable UI components
  hooks/       Auth and push-notification hooks
  services/    API client
  theme/       Design tokens
  utils/       Shared utilities
assets/        Images and static assets
```

## Getting started

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npx expo start
```

Then open the app in a development build, an Android emulator, an iOS simulator, or Expo Go. The client expects the MindLink API to be reachable; in development it locates the backend on your local network.

Other scripts:

```bash
npm run android   # Start on Android
npm run ios       # Start on iOS
npm run web       # Start on web
npm run lint      # Run ESLint
```

## Roadmap

- Deploy the API service and point the client at the production URL
- Add screenshots and a short demo of the companion experience
- Expand automated tests for authentication and core user flows
- Prepare store-ready builds with EAS

## Author

**Stephen Kimanzi** — Computer Science graduate and mobile developer based in Thika, Kenya, specialising in React Native, Expo and TypeScript, with full-stack experience across Node.js, Express and MongoDB.

## Licence

See [LICENSE](LICENSE).
