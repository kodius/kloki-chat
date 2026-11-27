/**
 * The app's typeface, in one place.
 *
 * Kloki's web app has always been Raleway (`apps/users/app/layout.tsx` loads
 * 400/500/600/700 and `globals.css` applies it to `body`). Mobile shipped with
 * no font at all: nothing called `useFonts`, `assets/fonts` was empty, and
 * `expo-font` was only a transitive dependency — so iOS drew San Francisco,
 * Android drew Roboto, and neither was Kloki.
 *
 * **One family name, five files.** The five weights are registered under the
 * single family `Raleway` by the `expo-font` config plugin in `app.json`, so
 * `fontWeight` keeps working exactly as it did: on iOS CoreText picks the face
 * out of the family, on Android the plugin writes a `res/font` XML family and
 * calls `ReactFontManager.addCustomFont`. The alternative — one family name per
 * weight, the shape `@expo-google-fonts/*` hands you — would have meant a JS
 * weight→family resolver, and that cannot see a weight that arrives as a
 * NativeWind class (`font-bold`), because className is resolved below us.
 *
 * Registration is native, not runtime: the faces are in the binary, so there is
 * no `useFonts` gate and no frame where the app draws in the system font and
 * reflows. The cost is that adding or removing a weight needs a new native
 * build, which is the right trade for a font that never changes.
 *
 * The five weights are what the app actually asks for: 400 body, 500 captions,
 * 600 labels, 700 figures, 800 the `metric` variant. Asking for a sixth gets a
 * synthesised face on Android and the nearest neighbour on iOS, so if a design
 * needs one, add the file here rather than living with the fake.
 */
export const FONT_FAMILY = "Raleway";
