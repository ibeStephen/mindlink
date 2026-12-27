# Security Policy

MindLink handles sensitive wellbeing data, so security reports are taken seriously.

## Reporting a vulnerability

Please do not open a public issue for a security vulnerability.

Instead, contact the maintainer privately through GitHub: [github.com/ibeStephen](https://github.com/ibeStephen). Include:

- A description of the vulnerability and where it occurs
- Steps to reproduce it
- The potential impact, especially on user data or account access

You should receive an acknowledgement as soon as the maintainer is able to respond. Please allow reasonable time for a fix before any public disclosure.

## Scope

In scope: this mobile client, its handling of authentication tokens and user data, and anything that could expose another user's mood, journal, medication or chat data.

Out of scope: the private backend repository (report concerns the same way and they will be handled there), and third-party services such as Expo, MongoDB Atlas and OpenAI.

## Good practice for users

- Never share your MindLink password or authentication tokens.
- Report anything that looks like another user's data appearing in your account immediately, using the private route above.
