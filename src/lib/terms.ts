/**
 * The 313 Tribe Waiver and Terms: its text, and whether someone still has to
 * agree to it.
 *
 * New members agree on the sign-up screen; anyone else (members from before
 * the waiver, or a sign-up whose write didn't land) is sent to
 * app/(gate)/terms.tsx by the auth gate until they do. Agreeing saves
 * `termsVersion`, `termsAcceptedAt` and `adultConfirmed` on users/{uid}; the
 * Firestore rules let a member set them but never clear them or lower the
 * version.
 *
 * Changing the wording: fix typos freely. When the meaning changes, bump
 * TERMS_VERSION and WAIVER.updated, and everyone is asked to agree again.
 */

export const TERMS_VERSION = 1;

type TermsFields = { termsVersion?: number | null };

/** True until this person has agreed to the current version. */
export function needsTerms(user: TermsFields | null | undefined): boolean {
  if (!user) return false;
  const v = user.termsVersion;
  return typeof v !== 'number' || v < TERMS_VERSION;
}

/** What agreeing saves on users/{uid}. `now` is serverTimestamp() (the rules check it). */
export function termsAcceptance<T>(now: T) {
  return { termsVersion: TERMS_VERSION, termsAcceptedAt: now, adultConfirmed: true as const };
}

/** "13 Dec 2026", for the Settings row. */
export function formatAgreedOn(d: Date): string {
  return d.toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** The short version, shown on the one-time screen above the checkboxes. */
export const WAIVER_SUMMARY = [
  'Training and running can cause injury. You take part at your own risk.',
  'Our coaches and organizers are volunteers, not doctors or certified trainers.',
  'Check with a doctor if you have a health condition, and stop if something hurts.',
  'Carpools are between members. You ride at your own risk.',
];

export const WAIVER = {
  title: '313 Tribe Waiver and Terms',
  updated: 'December 2026',
  intro:
    'Please read this before you join. It’s written in plain words, but it’s still an agreement, and it means you give up some legal rights. If anything isn’t clear, please ask us first.',
  sections: [
    {
      title: 'Who we are',
      body: '313 Tribe is a community fitness group run by volunteers. It isn’t a company, a gym or a clinic. In this waiver, “313 Tribe” means the group, its organizers, coaches and volunteers, and the people who build and run the 313 Tribe app.',
    },
    {
      title: 'You must be 18 or older',
      body: '313 Tribe is for adults. By agreeing, you confirm you’re 18 or older.',
    },
    {
      title: 'Your health comes first',
      body: 'You decide whether you’re fit enough to take part. Please check with a doctor before you start, especially if you have a heart or lung condition, high blood pressure or an injury, are pregnant, or take medication that affects exercise. If your health changes, check again.',
    },
    {
      title: 'The risks',
      body: 'Strength training, running, carrying and pushing weights, and timed holds all carry risk. Injuries can include strains, sprains, falls and broken bones, and in rare cases heart problems or death. Outdoor runs add traffic, uneven ground, weather and low light. You understand these risks and choose to take part anyway.',
    },
    {
      title: 'Guidance, not medical advice',
      body: 'Our coaches and organizers are volunteers, not doctors, physiotherapists or certified trainers. Everything in the app, including workouts, levels, benchmarks, tips, exercise swaps and workouts read from photos by AI, is general guidance for a group. It isn’t advice made for you. Workouts read from photos can have mistakes, so check them before you start.',
    },
    {
      title: 'Look after yourself',
      body: 'Warm up, use weights you can control, and rest when you need to. Stop right away if you feel pain, dizziness, chest pain or trouble breathing, and tell someone nearby. If you’re not sure how to do something, ask or skip it.',
    },
    {
      title: 'Runs, events and carpools',
      body: 'Coming to a run or event is your choice. Carpools are arranged between members, and the driver is a member, not 313 Tribe. If you ride, you ride at your own risk.',
    },
    {
      title: 'Your belongings',
      body: '313 Tribe isn’t responsible for anything lost, stolen or damaged at runs or events.',
    },
    {
      title: 'Release of liability',
      body: 'You take part at your own risk. As far as the law allows, you agree not to hold 313 Tribe responsible, and you give up any claim against 313 Tribe, for injury, illness, death, loss or damage that comes from taking part. This includes harm caused by a mistake or carelessness (negligence) by any of them. It applies to you and to anyone who might make a claim on your behalf.',
    },
    {
      title: 'Changes',
      body: 'We may update this waiver. If we do, the app will ask you to read it and agree again before you carry on.',
    },
    {
      title: 'Leaving',
      body: 'You can stop taking part at any time, and you can delete your account in Settings.',
    },
    {
      title: 'Ontario law',
      body: 'This agreement follows the laws of Ontario, Canada. If one part of it can’t be enforced, the rest still applies.',
    },
  ],
  /** Followed by the support link (SUPPORT_LABEL, opening SUPPORT_URL). */
  contact: 'Questions? You can reach us through',
  closing: 'By ticking “I agree”, you confirm you’ve read this, you understand it, and you agree to it freely.',
};

export const SUPPORT_URL = 'https://youngmomins.com/313Tribe/';
export const SUPPORT_LABEL = 'youngmomins.com/313Tribe';
export const PRIVACY_URL = 'https://youngmomins.com/Tribe313-privacy-policy-and-account-deletion/';
