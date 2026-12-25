#!/bin/sh
# Compiles the game code and runs its checks. Needs Java 21.
set -e
cd "$(dirname "$0")"
javac -d build $(find src test -name '*.java')
java -cp build combat.WeaponTest
