package combat;

import java.util.Random;

/** Run with ./test.sh. Plain Java, nothing to install. */
public final class WeaponTest {
    private static final int SURE = 1_000_000_000; // an attack roll that all but always lands
    private static int checks;

    public static void main(String[] args) {
        bow(); scythe(); fang();
        System.out.println(checks + " checks passed");
    }

    private static void bow() {
        is(215, Weapon.bowDamage(250), "bow damage at 250 Magic");
        is(140, Weapon.bowAccuracy(250), "bow accuracy at 250 Magic");
        for (int m = 1; m <= 350; m++) {
            yes(Weapon.bowDamage(m) >= Weapon.bowDamage(m - 1) - 1, "bow damage keeps climbing at " + m);
            yes(Weapon.bowDamage(m) <= 250 && Weapon.bowAccuracy(m) <= 140, "bow stays under its caps at " + m);
        }
        is(250, Weapon.bowMagic(magic(400, 10, false)), "bow cap outside the Chambers");
        is(350, Weapon.bowMagic(magic(400, 10, true)), "bow cap inside the Chambers");
        is(120, Weapon.bowMagic(magic(50, 120, false)), "bow reads the higher of level and attack");
        yes(highest(Weapon.TWISTED_BOW, magic(250, 0, false), 0) == 107, "bow turns a 50 max hit into 107");
    }

    private static void scythe() {
        int[] hitsBySize = {1, 2, 3, 3, 3};
        for (int size = 1; size <= 5; size++) is(hitsBySize[size - 1], Weapon.SCYTHE_OF_VITUR.swing(sized(size), new Random(1)).length, "scythe hits on size " + size);
        is(49, highest(Weapon.SCYTHE_OF_VITUR, sized(3), 0), "scythe first hit");
        is(24, highest(Weapon.SCYTHE_OF_VITUR, sized(3), 1), "scythe second hit rounds down");
        is(12, highest(Weapon.SCYTHE_OF_VITUR, sized(3), 2), "scythe third hit rounds down");
    }

    private static void fang() {
        Random random = new Random(3);
        int low = Integer.MAX_VALUE, high = 0;
        for (int i = 0; i < 20_000; i++) {
            int hit = Weapon.OSMUMTENS_FANG.swing(fight(SURE, 0, 40, true, false), random)[0];
            low = Math.min(low, hit); high = Math.max(high, hit);
        }
        is(6, low, "fang lowest hit is 15%"); is(34, high, "fang highest hit is 85%");
        int a = 60, d = 90;
        double once = chance(a, d, 1), sameDefence = chance(a, d, 2), fresh = 1 - (1 - once) * (1 - once);
        near(once, landed(fight(a, d, 40, false, false)), "fang slash rolls once");
        near(sameDefence, landed(fight(a, d, 40, true, false)), "fang stab rolls twice against one defence roll");
        near(fresh, landed(fight(a, d, 40, true, true)), "fang in the Tombs re-rolls everything");
        yes(fresh > sameDefence && sameDefence > once, "each version is better than the last");
    }

    /** The exact chance that the best of some attack rolls beats one defence roll, by trying every outcome. */
    private static double chance(int attack, int defence, int tries) {
        double miss = 0;
        for (int d = 0; d <= defence; d++) miss += Math.pow(Math.min(d + 1, attack + 1) / (attack + 1.0), tries);
        return 1 - miss / (defence + 1);
    }

    private static double landed(Fight f) {
        Random random = new Random(11);
        int n = 400_000, hits = 0;
        for (int i = 0; i < n; i++) if (Weapon.OSMUMTENS_FANG.swing(f, random)[0] > 0) hits++;
        return hits / (double) n;
    }

    private static int highest(Weapon w, Fight f, int splat) {
        Random random = new Random(7);
        int best = 0;
        for (int i = 0; i < 20_000; i++) best = Math.max(best, w.swing(f, random)[splat]);
        return best;
    }

    private static Fight fight(int attack, int defence, int max, boolean stab, boolean tombs) { return new Fight(attack, defence, max, 1, 1, 0, stab, false, tombs); }
    private static Fight sized(int size) { return new Fight(SURE, 0, 49, size, 1, 0, false, false, false); }
    private static Fight magic(int level, int attack, boolean chambers) { return new Fight(1_000_000, 0, 50, 1, level, attack, false, chambers, false); }
    private static void is(int want, int got, String what) { yes(want == got, what + ": wanted " + want + ", got " + got); }
    private static void near(double want, double got, String what) { yes(Math.abs(want - got) < .004, what + ": wanted " + want + ", got " + got); }
    private static void yes(boolean ok, String what) { checks++; if (!ok) throw new AssertionError(what); }
}
