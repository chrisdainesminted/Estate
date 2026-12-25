package combat;

import java.util.random.RandomGenerator;

/** Weapons whose attacks break the normal rules. Each swing returns the damage of every hitsplat; 0 is a miss. */
public enum Weapon {
    /** Stronger the more Magic the target has. */
    TWISTED_BOW {
        @Override public int[] swing(Fight f, RandomGenerator random) {
            int magic = bowMagic(f);
            int attack = f.attackRoll() * bowAccuracy(magic) / 100, max = f.maxHit() * bowDamage(magic) / 100;
            return new int[] {hit(attack, f.defenceRoll(), max, random)};
        }
    },
    /** Sweeps big targets up to three times, each hit half as strong as the one before. */
    SCYTHE_OF_VITUR {
        @Override public int[] swing(Fight f, RandomGenerator random) {
            int[] hits = new int[Math.clamp(f.targetSize(), 1, 3)];
            for (int i = 0, max = f.maxHit(); i < hits.length; i++, max /= 2) hits[i] = hit(f.attackRoll(), f.defenceRoll(), max, random);
            return hits;
        }
    },
    /** Never hits very low or very high, and gets a second try at landing a stab. */
    OSMUMTENS_FANG {
        @Override public int[] swing(Fight f, RandomGenerator random) {
            int defence = roll(f.defenceRoll(), random);
            boolean lands = roll(f.attackRoll(), random) > defence;
            if (!lands && f.stabbing()) {
                if (f.inTombs()) defence = roll(f.defenceRoll(), random); // the Tombs also re-roll the target's defence
                lands = roll(f.attackRoll(), random) > defence;
            }
            int trim = f.maxHit() * 15 / 100;
            return new int[] {lands ? random.nextInt(trim, f.maxHit() - trim + 1) : 0};
        }
    };

    public abstract int[] swing(Fight fight, RandomGenerator random);

    /** The bow reads the higher of the target's Magic level and Magic attack, up to 250, or 350 in the Chambers. */
    static int bowMagic(Fight f) {
        return Math.min(Math.max(f.targetMagicLevel(), f.targetMagicAttack()), f.inChambers() ? 350 : 250);
    }

    static int bowAccuracy(int magic) { return bow(140, 10, 100, 140, magic); }

    static int bowDamage(int magic) { return bow(250, 14, 140, 250, magic); }

    /** A percentage that climbs with the target's Magic and flattens out near the cap. */
    private static int bow(int base, int less, int peak, int cap, int magic) {
        int gap = 3 * magic / 10 - peak;
        return Math.clamp(base + (3 * magic - less) / 100 - gap * gap / 100, 0, cap);
    }

    private static int hit(int attackRoll, int defenceRoll, int max, RandomGenerator random) {
        return roll(attackRoll, random) > roll(defenceRoll, random) ? roll(max, random) : 0;
    }

    private static int roll(int max, RandomGenerator random) { return random.nextInt(max + 1); }
}
