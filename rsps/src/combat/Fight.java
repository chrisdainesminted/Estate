package combat;

/**
 * One attack, with everything about the target that a weapon's effect may care about.
 * The rolls and max hit come from levels, gear and prayers before the weapon's own effect.
 */
public record Fight(int attackRoll, int defenceRoll, int maxHit, int targetSize, int targetMagicLevel,
                    int targetMagicAttack, boolean stabbing, boolean inChambers, boolean inTombs) {
}
