# Gear references

Every piece of gear the kitbash fighters wear starts from a museum photograph. `scripts/clash-gear.py cut`
cuts each one out into `src/`, and the kitbash turns the cut-outs into pixel art at game size: the photo is
put in place at full size, averaged down, mapped onto a hue-shifted ramp, and given a two-colour outline.
Swords are rotated the pixel-art way (RotSprite): blown up, turned, and shrunk back block by block.

| file | what | licence | source |
|---|---|---|---|
| ref/blade.jpg | Blade for a Sword (Katana), MET DP162177 | CC0 | https://commons.wikimedia.org/wiki/File:Blade_for_a_Sword_(Katana)_MET_DP162177.jpg |
| ref/hilt.jpg | Blade and Mounting for a Sword (Katana) 4, MET | CC0 | https://commons.wikimedia.org/wiki/File:Blade_and_Mounting_for_a_Sword_(Katana)_4.jpg |
| ref/cape.jpg | Svart kappa, Skoklosters slott 100453 | public domain | https://commons.wikimedia.org/wiki/File:Svart_kappa_-_Skoklosters_slott_-_100453.tif |
| ref/skirt.jpg | Skirt, MET 1973.110.2ab (side) | CC0 | https://commons.wikimedia.org/wiki/File:Skirt_MET_1973.110.2ab_S.jpg |
| ref/apron.jpg | Apron, MET 1991.385.1 | CC0 | https://commons.wikimedia.org/wiki/File:Apron_MET_1991.385.1.jpg |
| ref/sniper.jpg | M24 Rifle (7414626896) | public domain (US Army) | https://commons.wikimedia.org/wiki/File:M24_Rifle_(7414626896).jpg |

Who wears what is in the `CAPE`, `COAT`, `SKIRT` and `LONG_SKIRT` tables in `scripts/clash-kitbash.py`.
To add gear, drop a CC0 or public-domain photo of it here, add its cut to `cut()`, and hang it in `dress()`.

The M24 sniper (`sniper()` in clash-gear.py) was used for an aim frame before the pack gave Sinon-based fighters their own rifle frames.
