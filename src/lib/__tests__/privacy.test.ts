import { splitProfile } from '../privacy';

const home = { lat: 42.3, lng: -83 };
const newHome = { lat: 42.4, lng: -83.1 };
const nothing = { drop: [], set: {}, move: {} };

/** What both docs look like afterwards, as the server applies it. */
function apply(pub: Record<string, unknown>, priv: Record<string, unknown>) {
  const { drop, set, move } = splitProfile(pub, priv);
  const after = { ...pub, ...set };
  for (const f of drop) delete (after as Record<string, unknown>)[f];
  return { pub: after as Record<string, unknown>, priv: { ...priv, ...move } };
}

describe('splitProfile', () => {
  const old = {
    firstName: 'Amy',
    email: 'amy@example.com',
    phone: '555',
    address: '1 Main St',
    addressGeo: home,
    expoPushToken: 'tok',
    shareLocation: false,
  };
  const { firstName, shareLocation, ...details } = old;

  it('moves everything private off an old profile, and then has nothing left to do', () => {
    const after = apply(old, {});
    expect(after.pub).toEqual({ firstName, shareLocation });
    expect(after.priv).toEqual(details);
    expect(splitProfile(after.pub, after.priv)).toEqual(nothing);
  });

  it('leaves the pin where members can see it while it’s shared', () => {
    const after = apply({ ...old, shareLocation: true }, {});
    expect(after.pub).toEqual({ firstName, shareLocation: true, addressGeo: home });
    expect(after.priv.addressGeo).toEqual(home);
    expect(splitProfile(after.pub, after.priv)).toEqual(nothing);
  });

  it('shares and unshares the pin when an older app only flips the switch', () => {
    expect(apply({ shareLocation: true }, { addressGeo: home }).pub).toEqual({ shareLocation: true, addressGeo: home });
    const off = apply({ shareLocation: false, addressGeo: home }, { addressGeo: home });
    expect(off.pub).toEqual({ shareLocation: false });
    expect(off.priv).toEqual({ addressGeo: home });
  });

  it('keeps private details when an older app, which can’t see them, saves blanks', () => {
    const after = apply({ phone: null, address: null, addressGeo: null, expoPushToken: null }, details);
    expect(after.priv).toEqual(details);
    expect(after.pub).toEqual({ addressGeo: null });
  });

  it('never keeps the old home’s pin with a new address', () => {
    expect(apply({ address: '2 New St' }, { address: '1 Main St', addressGeo: home }).priv).toEqual({
      address: '2 New St',
      addressGeo: null,
    });
    // Shared: the old pin comes off the map too.
    const shared = { shareLocation: true, address: '2 New St', addressGeo: home };
    expect(apply(shared, { address: '1 Main St', addressGeo: home }).pub).toEqual({ shareLocation: true });
    // The lookup worked: the new pin is kept.
    expect(apply({ ...shared, addressGeo: newHome }, { address: '1 Main St', addressGeo: home }).priv.addressGeo).toEqual(newHome);
  });

  it('never lets a typed email replace the sign-in one', () => {
    expect(apply({ email: 'coach@example.com' }, { email: 'amy@example.com' }).priv.email).toBe('amy@example.com');
  });

  it('marks demo accounts once', () => {
    const after = apply({ email: 'danishsumroo+one@gmail.com' }, {});
    expect(after.pub).toEqual({ isDemo: true });
    expect(splitProfile(after.pub, after.priv)).toEqual(nothing);
  });
});
