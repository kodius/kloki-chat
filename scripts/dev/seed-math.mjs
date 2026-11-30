/**
 * Sends formulas to the DM-with-yourself of a DEV chat account: the kinds
 * the app lays out natively, and some it shows as TeX source instead.
 *
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-math.mjs
 *
 * Only that DM is written to.
 */
import { form, signIn } from "./sign-in.mjs";

const block = (tex) => "```math\n" + tex + "\n```";

const MESSAGES = [
  "U retku: $$ e^{i\\pi} + 1 = 0 $$, pa $$ a_n = a_{n-1} + a_{n-2} $$ i $$ x_i^2 $$ usred teksta koji ide dalje.",
  block(
    "\\Huge 1 \\huge 2 \\LARGE 3 \\Large 4 \\large 5 \\normalsize 6 \\small 7 \\footnotesize 8 \\scriptsize 9 \\tiny 0",
  ),
  block("⟨ \\big( \\Big[ \\bigg⌈ \\Bigg⌊"),
  block("a' \\quad x_n \\quad _u^o \\quad a\\raisebox{0.25em}{b}c"),
  block("\\KaTeX \\quad \\LaTeX"),
  block(
    "\\color{#f00} 0 \\quad \\textcolor{red}{1} \\quad \\mathbf{B} \\mathit{I} \\mathbb{R} \\mathcal{C} \\mathfrak{F} \\mathtt{T} \\mathsf{S}",
  ),
  block(
    "1 \\! 2 \\quad 1 \\, 2 \\quad 1 \\: 2 \\quad 1 \; 2 \\quad 1 \\qquad 2",
  ),
  block(
    "\\alpha + \\beta \\leq \\gamma \\times \\delta \\neq \\infty \\in \\mathbb{N}",
  ),
  "Što ne crtamo, pokaže se kao izvor: $$ \\frac{a}{b} $$ i",
  block("\\int_0^1 x^2 \\, dx = \\frac{1}{3} \\quad \\sqrt{2}"),
];

const main = async () => {
  const { realm, userId, auth } = await signIn();
  for (const content of MESSAGES) {
    const response = await fetch(`${realm}/api/v1/messages`, {
      method: "POST",
      headers: { ...form, Authorization: auth },
      body: new URLSearchParams({
        type: "direct",
        to: JSON.stringify([userId]),
        content,
      }),
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }
  }
  console.log(`Sent to the DM with yourself on ${realm}.`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
