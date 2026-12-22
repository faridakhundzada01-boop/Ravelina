# How fitting works

[IDM-VTON](https://github.com/yisol/IDM-VTON) and [OOTDiffusion](https://github.com/levihsu/OOTDiffusion) synthesize a dressed person from garment and person images. A hosted service such as [FASHN on fal](https://fal.ai/models/fal-ai/fashn/tryon/v1.6) trades local GPU operation for an external image transfer. These systems produce a new image. [Meshy multi-image reconstruction](https://docs.meshy.ai/en/api/multi-image-to-3d) produces a 3D asset for orbit inspection. A generated mesh may need rigging for pose changes.

Ravelina uses [Product structured data](https://schema.org/Product) and Open Graph for garment intake. Blocked retailers fall back to an image and editable attributes. Local photo fitting uses a shaded garment mask over a framed reference photo. Studio uses an articulated MakeHuman mesh with adjustable proportions, cloth and hair. Both local views are illustrative.

The optional HTTP try-on adapter accepts multipart body and clothing images and context, returning a JPEG, WebP or PNG. Configure TRYON_PROVIDER=http, TRYON_API_URL and TRYON_API_KEY only after reviewing the operator's retention, deletion, consent and onward-transfer terms. Vendor-specific adapters must translate their native request and job formats. The default flow processes fitting images in the browser.
