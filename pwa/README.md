# PWA Monitoring Sapi

This installable launcher opens the existing Google Apps Script dashboard in a separate browser tab. It intentionally does not embed the dashboard, so the Apps Script endpoint does not need to allow cross-site framing.

## Deploy to Firebase Hosting

1. Create a Firebase project and choose the Spark (no-cost) plan.
2. Install the Firebase CLI if needed: `npm install -g firebase-tools`
3. From the project root, sign in: `firebase login`
4. Deploy Hosting: `firebase deploy --only hosting --project YOUR_FIREBASE_PROJECT_ID`
5. Open the Hosting URL shown by the CLI on the phone.

## Install on a phone

- Android: open the Hosting URL in Chrome and choose **Install app** or **Add to Home screen**.
- iPhone: open the Hosting URL in Safari, tap **Share**, then **Add to Home Screen**.

The installed launcher needs an internet connection to open the dashboard.

## Dashboard access and privacy

The dashboard Apps Script web app runs as its deploying owner and is configured for anonymous access. Anyone with the dashboard URL can view its data; the Firebase Hosting launcher does not add authentication or restrict access. Do not publish sensitive or confidential data through this configuration.
