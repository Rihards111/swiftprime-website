# House look – the same 5 images for every label project

Every project gets exactly these 5 images, 1800×1350 px (4:3), JPG quality 90, named `<project>-1.jpg` … `<project>-5.jpg`:

| # | Shot | Camera | Scene |
|---|---|---|---|
| 1 | Cover | 3/4 front, eye level slightly above, 50 mm look | the product alone (or the range) on the house surface |
| 2 | Flat label | straight down | the printed label(s) lying flat on the house surface, real paper, a soft shadow at the edges |
| 3 | In use | 3/4, a little wider | one everyday or gift moment that fits the brand (kitchen, bathroom shelf, gift table, bar) |
| 4 | Shelf | front, eye level | the product on a shop shelf between products with NO readable brands |
| 5 | Close-up | very close, shallow depth | the label detail: paper texture, print, finish |

**Always the same:**
- Light: soft daylight from the left, one window, gentle shadow to the right; no coloured light, no harsh flash.
- House surface: light natural oak or pale linen; background a warm off-white wall, blurred.
- Colour: neutral, natural; the finishing step gives every image the same grade (slight warmth, soft contrast, fine grain).
- Props: max 2, real and related to the product (honey → a wooden dipper; candle → a match box without text). No hands unless the shot needs them.
- The label on the product is BLANK in the Gemini image (same shape and size as the real label, plain paper). The real label is placed by `place_label.py`. Gemini never writes or redesigns a label.
- No real brands anywhere in the scene. No text in the scene except our label.

**Prompt template (Gemini, one per shot):**
"Photorealistic product photo. <SHOT from the table>. <PRODUCT: container type, size, material, lid>, with a completely blank plain <paper colour> label wrapped around it, no text, no logo, no marks on the label. <SCENE from the table, props>. Soft daylight from the left through one window, gentle shadow to the right, light natural oak surface, warm off-white blurred wall. Natural colours, real materials, sharp focus on the product, 4:3. No text, no brands, no hands." + the reference photo of the house look (the approved pilot image) attached every time.

**Checks before Rihards sees it:** size and name right · the whole label visible and straight · every letter on the final file matches the flat label (zoom the close-up) · no text or brand Gemini added · same look as the reference.

## Rihards' notes

Every reason Rihards gives when he rejects an image becomes one line here, and every future set is checked against it.

- (none yet)
