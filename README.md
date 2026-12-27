# MindLink

![Expo](https://img.shields.io/badge/Expo-React%20Native-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-mobile-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Status](https://img.shields.io/badge/status-in%20development-orange)
![Licence](https://img.shields.io/badge/licence-MIT-green)

**An AI companion for mental wellness, built by [Stephen Kimanzi](https://github.com/ibeStephen).**

MindLink is a mental-wellness platform built around **Mia**, an AI companion that does more than talk — she acts. Mia can guide an inline breathing exercise mid-conversation, notice patterns across mood and sleep, and help everyday emotional support feel easier to reach. It is a solo-developer project: product design, mobile app, API and database design are all built and maintained by one developer.

> **Status:** In active development, not yet published on any app store. This repository contains the Expo mobile client. The Node.js/Express API lives in a separate private repository. The Sleep screen currently shows clearly-labelled sample data while its real data integration is finished; the other main screens run on real backend data.

## Meet Mia

Mia is the heart of MindLink:

- **Conversational support** powered by OpenAI GPT-4o, with context from the user's mood and sleep history
- **Inline coping tools**, such as a guided 4-7-8 breathing exercise offered inside the chat
- **Pattern awareness** — mood shifts and sleep deficits inform how Mia responds
- **Crisis safety first** — a permanently visible crisis card, and a Befrienders Kenya call button surfaced in chat when a user writes about ending their life. There is no fully automated response to a crisis signal.

MindLink offers general wellbeing support. It is not a doctor, therapist or emergency service, and does not diagnose or treat.

## Features

- **Mia chat** — AI companion conversations with inline exercises and crisis support
- **Mood tracker** — quick daily check-ins with history and trends
- **Journal** — private entries stored against the user's account
- **Sleep health** — sleep score, stages and a CBT-I-style wind-down routine (sample data for now)
- **Medication** — medication list with dose logging and reminders
- **Onboarding** — a short, calm sign-up flow that personalises the experience
- **Profile & account** — settings, data export and account deletion
- **Push notifications** — morning check-ins and medication reminders in a real build

The design is deliberately calm and low-stimulation for evening use: a deep forest-dark theme (`#0B1A14`) with teal and navy, and DM Serif Display italic accents.

## Architecture

```text
┌─────────────────────────────┐        ┌──────────────────────────────┐
│  Mobile client (this repo)  │        │  API (private repository)    │
│  React Native + Expo        │  HTTPS │  Node.js + Express           │
│  TypeScript, React          ├───────►│  JWT auth, refresh-token     │
│  Navigation, AsyncStorage   │        │  rotation, rate limiting     │
└─────────────────────────────┘        └──────────┬───────────────────┘
                                                  │
                              ┌───────────────────┼───────────────────┐
                              ▼                   ▼                   ▼
                       MongoDB Atlas       OpenAI GPT-4o      Expo Push
                       (users, mood,       (Mia companion)    Notifications
                        journal, chat)
```

- **Client:** React Native with Expo and React Navigation, written in TypeScript. Ten screens: welcome, onboarding, home, Mia chat, sleep, journal, mood tracker, medication, profile and login.
- **API:** Node.js and Express REST API in a separate private repository, with controllers for auth, chat, mood, journal, medication, user and push notifications, plus legal pages (privacy, terms, account deletion) served by the backend.
- **Data:** MongoDB Atlas for accounts, mood logs, journal entries, medications, dose logs and chat messages.
- **Auth:** JWT access tokens with refresh-token rotation, bcrypt-hashed passwords, and auth rate limiting.
- **AI:** OpenAI GPT-4o, prompted with the user's recent mood and sleep context.

## Tech stack

| Layer | Technology |
| --- | --- |
| Mobile | React Native, Expo, React Navigation |
| Language | TypeScript |
| Local storage | AsyncStorage |
| Notifications | Expo Notifications |
| API | Node.js, Express |
| Database | MongoDB Atlas |
| Auth | JWT with refresh-token rotation |
| AI | OpenAI GPT-4o |

## Project structure

```text
App.tsx            App entry point
app.json           Expo configuration
assets/images/     Icon, splash and favicon assets
src/
  screens/         Welcome, onboarding, home, chat, sleep, journal,
                   mood tracker, medication, profile, login
  navigation/      React Navigation setup
  components/      Reusable UI components
  hooks/           Auth and push-notification hooks
  services/        API client
  theme/           Design tokens
  utils/           Shared utilities
```

## Getting started

You will need Node.js and the Expo tooling. The client expects the MindLink API to be reachable; in development it locates the backend on your local network.

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npx expo start
```

Then open the app in a development build, an Android emulator, an iOS simulator, or Expo Go. Push reminders require a real build and do not work in Expo Go.

Other scripts:

```bash
npm run android   # Start on Android
npm run ios       # Start on iOS
npm run web       # Start on web
npm run lint      # Run ESLint
```

## Screenshots

Screenshots and a short demo of the Mia experience are coming soon.

## Roadmap

- Deploy the API service and point the client at the production URL
- Connect the Sleep screen to real backend data
- Wire up password-reset email end to end
- Add screenshots and a short demo
- Expand automated tests for authentication and core user flows
- Prepare store-ready builds with EAS and closed testing
- Symptom diary, student-burnout tool and CBT/DBT exercises
- Therapist bridge and post-discharge support in a later phase

## Contributing

Issues and suggestions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). For security concerns, see [SECURITY.md](SECURITY.md). Changes are tracked in [CHANGELOG.md](CHANGELOG.md).

## Author

**Stephen Kimanzi** — Computer Science graduate and mobile developer based in Thika, Kenya, specialising in React Native, Expo and TypeScript, with full-stack experience across Node.js, Express and MongoDB.

## Licence

MIT — see [LICENSE](LICENSE).
