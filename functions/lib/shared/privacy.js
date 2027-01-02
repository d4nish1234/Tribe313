"use strict";
// What stays private about a member, kept free of imports so the app and its
// jest suite share it (src/lib/__tests__/privacy.test.ts).
//
// Approved members can read each other's `users/{uid}`, and rules can't hide
// single fields, so private details live in `userPrivate/{uid}`, which only
// the member and coaches can read.
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRIVATE_FIELDS = void 0;
exports.isDemoEmail = isDemoEmail;
exports.splitProfile = splitProfile;
/** Never left on `users/{uid}`. `addressGeo` is handled on its own: it's there only while the member shares it. */
exports.PRIVATE_FIELDS = ['email', 'phone', 'address', 'carpoolAddress', 'carpoolAddressGeo', 'expoPushToken'];
const samePlace = (a, b) => (a && b ? a.lat === b.lat && a.lng === b.lng : !a && !b);
/**
 * Test accounts: danishsumroo@gmail.com and any Gmail "+" alias of it
 * (danishsumroo+anything@gmail.com, including an empty suffix). Add more
 * patterns here.
 */
const DEMO_EMAILS = [/^danishsumroo(\+[^@]*)?@gmail\.com$/i];
function isDemoEmail(email) {
    return typeof email === 'string' && DEMO_EMAILS.some((re) => re.test(email.trim()));
}
/**
 * What to change so nothing private is on `users/{uid}`: fields to `drop` from
 * it and to `set` on it, and fields to `move` to `userPrivate/{uid}`. All
 * empty when it's already right, so the trigger that applies it settles.
 *
 * The app saves private details in the right place itself. This is for docs
 * from before the split, and for older app versions that still write here. An
 * older app can't see what was moved and saves blanks for it, so an empty
 * value is dropped without clearing the private one.
 */
function splitProfile(pub, priv) {
    const drop = exports.PRIVATE_FIELDS.filter((f) => f in pub);
    const set = {};
    const move = {};
    for (const f of drop) {
        // The private email comes from the sign-in account, so a typed one never replaces it.
        if (pub[f] == null || (f === 'email' && priv.email))
            continue;
        if (pub[f] !== priv[f])
            move[f] = pub[f];
    }
    const shown = pub.addressGeo;
    let home = priv.addressGeo;
    if (shown && !samePlace(shown, home)) {
        move.addressGeo = home = shown;
    }
    else if ('address' in move && home) {
        // A new address whose lookup failed: the pin is still the old home's.
        move.addressGeo = home = null;
    }
    const wanted = pub.shareLocation === true ? home : null;
    if (!samePlace(shown, wanted)) {
        if (wanted)
            set.addressGeo = wanted;
        else
            drop.push('addressGeo');
    }
    // Members' apps leave demo accounts out of lists without seeing anyone's email.
    if (pub.isDemo !== true && isDemoEmail(priv.email ?? move.email))
        set.isDemo = true;
    return { drop, set, move };
}
//# sourceMappingURL=privacy.js.map