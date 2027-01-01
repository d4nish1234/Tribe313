const IS_DEV = process.env.APP_VARIANT === "development";

export default {
  expo: {
    name: IS_DEV ? "313 Tribe (Dev)" : "313 Tribe",
    slug: "tribe313",
    version: "1.2.5",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "tribe313",
    // The app is light only (white headers, Paper light theme): keep native
    // parts (status bar, pickers, alerts) light even in dark mode.
    userInterfaceStyle: "light",
    updates: {
      url: `https://u.expo.dev/${process.env.EAS_PROJECT_ID || "2ca8a19b-c0b7-4bc3-bf92-ac0e0f970331"}`,
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: IS_DEV ? "com.tribe313.app.dev" : "com.tribe313.app",
      config: {
        usesNonExemptEncryption: false,
      },
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "313 Tribe uses your location to show directions to events and ride pickups.",
      },
    },
    android: {
      package: IS_DEV ? "com.tribe313.app.dev" : "com.tribe313.app",
      // Firebase's Android config, which Android needs for push tokens (FCM).
      // Not in git (the repo is public): EAS builds get it from the
      // GOOGLE_SERVICES_JSON file variable, local ones from ./google-services.json.
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? "./google-services.json",
      adaptiveIcon: {
        backgroundColor: "#1F3D2B",
        // Same artwork, shrunk so Android's round/squircle masks don't clip the 3s.
        foregroundImage: "./assets/images/adaptive-icon.png",
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      permissions: ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"],
      config: {
        googleMaps: {
          apiKey: process.env.GOOGLE_MAPS_API_KEY,
        },
      },
    },
    web: {
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          // Same green as the icon (theme primary), so the logo sits on one solid colour.
          backgroundColor: "#1F3D2B",
          dark: {
            backgroundColor: "#1F3D2B",
          },
        },
      ],
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission:
            "313 Tribe uses your location to show directions to events and ride pickups.",
        },
      ],
      [
        "expo-notifications",
        {
          // Android shows only the shape, so this must be white on transparent.
          icon: "./assets/images/notification-icon.png",
          color: "#1F3D2B",
        },
      ],
      "@react-native-community/datetimepicker",
      "./plugins/withOptionalPortrait",
      // The timer only plays beeps: no microphone permission on either platform.
      ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
      // Coaches photograph a workout for the AI to read. No video, so no microphone.
      [
        "expo-image-picker",
        {
          cameraPermission: "313 Tribe uses the camera so coaches can photograph a workout to add to an event.",
          photosPermission: "313 Tribe lets coaches choose photos of a workout to add to an event.",
          microphonePermission: false,
        },
      ],
    ],
    extra: {
      eas: {
        projectId: process.env.EAS_PROJECT_ID || "2ca8a19b-c0b7-4bc3-bf92-ac0e0f970331",
      },
      firebase: {
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN,
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.FIREBASE_APP_ID,
      },
    },
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
  },
};
