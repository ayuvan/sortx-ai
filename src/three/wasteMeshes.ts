import * as THREE from 'three';
import type { MeshKind, WasteItem } from '../data/wasteCatalog';

/**
 * Infers the closest built-in 3D shape for any newly entered or approved item
 * so items outside the original 20 sculpted shapes still look recognizable and
 * are NEVER rejected from sorting.
 */
export function inferMeshKindFromItem(item: Pick<WasteItem, 'name' | 'meshKind'>): MeshKind {
  if (item.meshKind && item.meshKind !== 'custom-parcel') {
    return item.meshKind;
  }
  const n = item.name.toLowerCase();

  // Lighting & glass sharps
  if (/tube\s*light|tubelight|fluorescent|neon\s*tube/.test(n)) return 'tube-light';
  if (/bulb|cfl|led\s*lamp|lamp|lantern/.test(n)) return 'light-bulb';
  if (/broken\s*glass|mirror|shard|window\s*glass|glass\s*piece/.test(n)) return 'shard-glass';

  // Medical & hygiene shapes
  if (/syringe|needle|sharps|lancet|injection/.test(n)) return 'syringe-box';
  if (/mask|n95|wipe|tissue|cotton|bandage|gauze|napkin\s*wrap/.test(n)) return 'mask-ppe';
  if (/tablet|pill|medicine|pharma|capsule|blister|strip|ointment/.test(n)) return 'medicine-strip';
  if (/diaper|nappy|pampers/.test(n)) return 'diaper-wrap';
  if (/sanitary|pad|menstrual|tampon/.test(n)) return 'sanitary-wrap';

  // Electronics & cables
  if (/phone|mobile|smartphone|laptop|tablet\s*pc|remote|keyboard|mouse|circuit|pcb|gadget|electronic|camera|watch|power\s*bank/.test(n)) {
    return 'phone-device';
  }
  if (/charger|adapter|earphone|headphone|usb/.test(n)) return 'charger-cable';
  if (/wire|cable|cord|rope|string|hose|rubber\s*band|elastic/.test(n)) return 'wire-coil';
  if (/battery|batteries|cell|alkaline|lithium/.test(n)) return 'battery';

  // Footwear & fabric
  if (/shoe|sneaker|slipper|sandal|boot|flip\s*flop|heel|footwear/.test(n)) return 'shoe';
  if (/cloth|shirt|tshirt|t-shirt|pant|jeans|rag|towel|sock|fabric|textile|bedsheet|curtain|dress|saree|scarf|cotton\s*cloth/.test(n)) {
    return 'clothing';
  }

  // Cans, aerosols, drums, containers
  if (/spray|aerosol|deodorant|perfume|insecticide|repellent|hairspray|disinfectant/.test(n)) return 'spray-can';
  if (/paint|thinner|chemical|solvent|varnish|polish|bleach|oil\s*tin/.test(n)) return 'paint-tin';
  if (/bucket|jug|jerry\s*can|drum|pail|gallon|bin|basket|crate/.test(n)) return 'bucket-drum';
  if (/shampoo|detergent|lotion|soap\s*bottle|conditioner|sanitizer/.test(n)) return 'shampoo-bottle';
  if (/bottle|flask|water\s*bottle|pet|soda\s*bottle|wine/.test(n)) return 'pet-bottle';
  if (/jar|tumbler|vase|mug\s*glass|pickle\s*jar|jam\s*jar/.test(n)) return 'glass-jar';
  if (/can|soda|drink\s*can|cola|beer/.test(n)) return 'aluminum-can';
  if (/tin|soup\s*tin|food\s*tin/.test(n)) return 'steel-tin';

  // Plates, cups, cutlery, flat packaging
  if (/paper\s*cup|tea\s*cup|coffee\s*cup|chai\s*cup|cup|tumbler|disposable\s*cup/.test(n)) return 'disposable-cup';
  if (/plate|dish|bowl|thermocol|styrofoam|tray|platter|saucer/.test(n)) return 'plate-dish';
  if (/spoon|fork|knife|cutlery|straw|chopstick/.test(n)) return 'cutlery-fork';
  if (/pen|pencil|marker|toothbrush|brush|comb|stick|skewer|tube|toothpaste/.test(n)) return 'pen-marker';
  if (/tire|tyre|wheel|ring|bangle|cd|dvd|disc|record|lid|cap/.test(n)) return 'tire-ring';

  // Paper, boxes, bags
  if (/pizza|flat\s*box|cake\s*box|burger\s*box/.test(n)) return 'food-box';
  if (/book|notebook|magazine|diary|journal|folder|binder|file/.test(n)) return 'book-notebook';
  if (/newspaper|paper|receipt|pamphlet|brochure|envelope|letter|sheet|card/.test(n)) return 'newspaper';
  if (/carton|milk\s*packet|tetra|juice\s*box|pouch/.test(n)) return 'milk-carton';
  if (/cardboard|box|package|parcel|shipping/.test(n)) return 'cardboard-box';
  if (/foil|wrapper|chocolate\s*wrap|chips\s*packet|crisp|sachet/.test(n)) return 'foil-wrap';
  if (/bubble|film|cling\s*wrap|stretch\s*wrap/.test(n)) return 'bubble-wrap';
  if (/bag|polythene|plastic\s*cover|carry\s*bag|sack|tote/.test(n)) return 'plastic-bag';
  if (/tub|container|tupperware|takeaway|lunch\s*box/.test(n)) return 'plastic-container';

  // Organics & natural shapes (matched strictly by physical shape)
  if (/coconut|hard\s*shell|walnut|almond\s*shell|nut\s*shell/.test(n)) return 'coconut-shell';
  if (/bone|fish\s*bone|rib|meat\s*scrap|chicken/.test(n)) return 'bone-scrap';
  if (/banana|plantain/.test(n)) return 'banana-peel';
  if (/orange|citrus|lemon|lime|mandarin|grapefruit|pomelo/.test(n)) return 'orange-peels';
  if (/coffee|grounds|espresso/.test(n)) return 'coffee-grounds';
  if (/tea|chai\s*leaf|matcha/.test(n)) return 'tea-leaves';
  if (/apple|pear|peach|plum|guava|mango/.test(n)) return 'apple-core';
  if (/egg/.test(n)) return 'eggshells';
  if (/rice|pasta|noodle|curd|porridge|dal|curry/.test(n)) return 'cooked-rice';
  if (/bread|bun|roti|chapati|toast|naan|biscuit|cake/.test(n)) return 'stale-bread';
  if (/leaf|leaves|grass|flower|garden|twig|branch|petal|plant|bouquet/.test(n)) return 'leaf-clippings';
  if (/veg|peel|scrap|food|onion|potato|tomato|carrot|fruit|salad/.test(n)) return 'veg-trimmings';

  // Neutral shape fallback: NEVER assume a shape belongs to a specific bin category
  return 'custom-parcel';
}

/**
 * Creates a distinct multi-part procedural 3D mesh group for all built-in items
 * plus sanitary, special, and shape-similar fallback meshes for any user-entered waste item.
 */
export function buildWasteItemMesh(item: WasteItem): THREE.Group {
  const g = new THREE.Group();
  const primary = new THREE.Color(item.primaryColor);
  const secondary = new THREE.Color(item.secondaryColor);
  const kind = inferMeshKindFromItem(item);

  switch (kind) {
    case 'pet-bottle': {
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.14, 0.0),
        new THREE.Vector2(0.15, 0.24),
        new THREE.Vector2(0.135, 0.34),
        new THREE.Vector2(0.145, 0.42),
        new THREE.Vector2(0.065, 0.56),
        new THREE.Vector2(0.06, 0.63),
      ];
      const bottle = new THREE.Mesh(
        new THREE.LatheGeometry(pts, 20),
        new THREE.MeshPhysicalMaterial({
          color: primary,
          roughness: 0.14,
          metalness: 0.05,
          transparent: true,
          opacity: 0.72,
          clearcoat: 1.0,
        })
      );
      bottle.position.y = -0.3;
      g.add(bottle);

      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.148, 0.148, 0.18, 20, 1, true),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.45, side: THREE.DoubleSide })
      );
      label.position.y = -0.02;
      g.add(label);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.06, 16),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.38 })
      );
      cap.position.y = 0.34;
      g.add(cap);
      break;
    }

    case 'cardboard-box': {
      const boxMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.88, metalness: 0.0 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.42), boxMat);
      g.add(body);
      const tape = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.37, 0.43),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.62 })
      );
      g.add(tape);
      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.4), boxMat);
      flapL.position.set(-0.14, 0.21, 0);
      flapL.rotation.z = 0.32;
      g.add(flapL);
      const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.4), boxMat);
      flapR.position.set(0.14, 0.21, 0);
      flapR.rotation.z = -0.24;
      g.add(flapR);
      break;
    }

    case 'food-box': {
      // Flat pizza-box style carton
      const boxMat = new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.9 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0xb54434, roughness: 0.72 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.54), boxMat);
      g.add(base);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.32), accentMat);
      stripe.position.y = 0.05;
      g.add(stripe);
      break;
    }

    case 'foil-wrap': {
      const foilMat = new THREE.MeshStandardMaterial({
        color: 0xd0d7de,
        roughness: 0.28,
        metalness: 0.88,
      });
      const blob = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), foilMat);
      blob.scale.set(1.15, 0.82, 0.98);
      g.add(blob);
      const fold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.22), foilMat);
      fold.rotation.set(0.4, 0.6, -0.3);
      fold.position.set(0.08, 0.06, 0.04);
      g.add(fold);
      break;
    }

    case 'aluminum-can': {
      const metal = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.24, metalness: 0.88 });
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.44, 22),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.28, metalness: 0.72 })
      );
      g.add(body);
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.018, 10, 22), metal);
      topRim.rotation.x = Math.PI / 2;
      topRim.position.y = 0.22;
      g.add(topRim);
      const botRim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.018, 10, 22), metal);
      botRim.rotation.x = Math.PI / 2;
      botRim.position.y = -0.22;
      g.add(botRim);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.03, 20), metal);
      topCap.position.y = 0.21;
      g.add(topCap);
      break;
    }

    case 'glass-jar': {
      const glass = new THREE.MeshPhysicalMaterial({
        color: primary,
        roughness: 0.12,
        metalness: 0.08,
        transparent: true,
        opacity: 0.68,
        clearcoat: 1.0,
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 22), glass);
      g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.155, 0.09, 20), glass);
      neck.position.y = 0.24;
      g.add(neck);
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.135, 0.06, 20),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.3, metalness: 0.75 })
      );
      lid.position.y = 0.31;
      g.add(lid);
      break;
    }

    case 'newspaper': {
      const paperMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.9 });
      const inkMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.85 });
      for (let i = 0; i < 4; i++) {
        const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.38), paperMat);
        sheet.position.y = -0.09 + i * 0.055;
        sheet.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.04;
        g.add(sheet);
      }
      const headline = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 0.06), inkMat);
      headline.position.set(0, 0.1, -0.1);
      g.add(headline);
      const cols = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.01, 0.16), inkMat);
      cols.position.set(0, 0.1, 0.06);
      g.add(cols);
      break;
    }

    case 'steel-tin':
    case 'paint-tin': {
      const steel = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.28, metalness: 0.85 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.38, 22), steel);
      g.add(body);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.174, 0.174, 0.24, 22, 1, true),
        new THREE.MeshStandardMaterial({
          color: kind === 'paint-tin' ? 0xd99e32 : secondary,
          roughness: 0.52,
          side: THREE.DoubleSide,
        })
      );
      g.add(band);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 10, 22), steel);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.19;
      g.add(ring);
      if (kind === 'paint-tin') {
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.19, 0.012, 8, 20, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0xc9d1d9, metalness: 0.85, roughness: 0.25 })
        );
        handle.rotation.x = 0.5;
        handle.position.y = 0.14;
        g.add(handle);
      }
      break;
    }

    case 'milk-carton': {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.44, 0.28),
        new THREE.MeshStandardMaterial({ color: primary, roughness: 0.52 })
      );
      g.add(base);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.288, 0.16, 0.288),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.48 })
      );
      stripe.position.y = -0.06;
      g.add(stripe);
      const gable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.2, 0.16, 4),
        new THREE.MeshStandardMaterial({ color: primary, roughness: 0.52 })
      );
      gable.rotation.y = Math.PI / 4;
      gable.position.y = 0.29;
      g.add(gable);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.05, 14),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.35 })
      );
      cap.position.set(0.06, 0.31, 0.06);
      cap.rotation.x = 0.35;
      g.add(cap);
      break;
    }

    case 'shampoo-bottle': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.38, metalness: 0.08 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.145, 0.48, 20), bodyMat);
      body.scale.set(1.15, 1, 0.72);
      g.add(body);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), bodyMat);
      shoulder.scale.set(1.12, 0.55, 0.72);
      shoulder.position.y = 0.23;
      g.add(shoulder);
      const pump = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.05, 0.11, 14),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.3 })
      );
      pump.position.y = 0.31;
      g.add(pump);
      const nozzle = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.032, 0.04),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.3 })
      );
      nozzle.position.set(0.05, 0.36, 0);
      g.add(nozzle);
      break;
    }

    case 'plastic-container': {
      const tubMat = new THREE.MeshStandardMaterial({
        color: primary,
        roughness: 0.32,
        transparent: true,
        opacity: 0.86,
      });
      const tub = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.34), tubMat);
      g.add(tub);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.045, 0.38),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.35 })
      );
      rim.position.y = 0.115;
      g.add(rim);
      break;
    }

    case 'bubble-wrap': {
      const filmMat = new THREE.MeshPhysicalMaterial({
        color: primary,
        roughness: 0.18,
        transparent: true,
        opacity: 0.7,
        clearcoat: 0.8,
      });
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.38), filmMat);
      sheet.rotation.z = 0.12;
      g.add(sheet);
      const bubGeo = new THREE.SphereGeometry(0.042, 10, 8);
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const b = new THREE.Mesh(bubGeo, filmMat);
          b.position.set(ix * 0.085, 0.03 + ix * 0.01, iz * 0.1);
          b.scale.y = 0.65;
          g.add(b);
        }
      }
      break;
    }

    case 'sanitary-wrap':
    case 'diaper-wrap': {
      // Wrapped newspaper/pouch sanitary bundle with red safety tape band
      const wrapMat = new THREE.MeshStandardMaterial({ color: 0xe2d8cc, roughness: 0.88 });
      const tapeMat = new THREE.MeshStandardMaterial({ color: 0xd9484d, roughness: 0.48 });
      const scale = kind === 'diaper-wrap' ? 1.18 : 0.92;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.38 * scale, 0.2 * scale, 0.28 * scale), wrapMat);
      g.add(body);
      const band1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.21 * scale, 0.29 * scale),
        tapeMat
      );
      g.add(band1);
      const band2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.39 * scale, 0.055, 0.06),
        tapeMat
      );
      band2.position.y = 0.095 * scale;
      g.add(band2);
      break;
    }

    case 'battery': {
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.36, metalness: 0.68 });
      const copperMat = new THREE.MeshStandardMaterial({ color: 0xd49535, roughness: 0.28, metalness: 0.82 });
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4dce2, roughness: 0.2, metalness: 0.9 });
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 20), darkMat);
      g.add(cell);
      const topBand = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.113, 0.14, 20), copperMat);
      topBand.position.y = 0.15;
      g.add(topBand);
      const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.055, 16), silverMat);
      nub.position.y = 0.24;
      g.add(nub);
      break;
    }

    case 'medicine-strip': {
      const foilMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.28, metalness: 0.78 });
      const pillMat = new THREE.MeshStandardMaterial({ color: 0xd96b6b, roughness: 0.42 });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.28), foilMat);
      g.add(plate);
      const domeGeo = new THREE.SphereGeometry(0.048, 12, 8);
      for (const ix of [-0.14, 0, 0.14]) {
        for (const iz of [-0.06, 0.06]) {
          const d = new THREE.Mesh(domeGeo, pillMat);
          d.scale.y = 0.65;
          d.position.set(ix, 0.035, iz);
          g.add(d);
        }
      }
      break;
    }

    case 'charger-cable': {
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.45, metalness: 0.25 });
      const plugMat = new THREE.MeshStandardMaterial({ color: 0xbac4ce, roughness: 0.25, metalness: 0.85 });
      const brick = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.18), darkMat);
      brick.position.set(-0.08, 0.02, 0);
      g.add(brick);
      const prong1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.03), plugMat);
      prong1.position.set(-0.22, 0.04, 0.045);
      prong1.rotation.z = Math.PI / 2;
      g.add(prong1);
      const prong2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.03), plugMat);
      prong2.position.set(-0.22, 0.04, -0.045);
      prong2.rotation.z = Math.PI / 2;
      g.add(prong2);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 22), darkMat);
      coil.position.set(0.14, -0.03, 0.02);
      coil.rotation.x = 0.7;
      g.add(coil);
      break;
    }

    case 'tube-light': {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xe6f0f5,
        roughness: 0.22,
        emissive: 0x7298ab,
        emissiveIntensity: 0.25,
        clearcoat: 0.8,
      });
      const capMat = new THREE.MeshStandardMaterial({ color: 0x7d8790, roughness: 0.35, metalness: 0.85 });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 18), glassMat);
      tube.rotation.z = Math.PI / 3;
      g.add(tube);
      const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 16), capMat);
      cap1.position.set(-0.27, -0.15, 0);
      cap1.rotation.z = Math.PI / 3;
      g.add(cap1);
      const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 16), capMat);
      cap2.position.set(0.27, 0.15, 0);
      cap2.rotation.z = Math.PI / 3;
      g.add(cap2);
      break;
    }

    case 'syringe-box': {
      // Rigid puncture-proof sharps safety box
      const boxMat = new THREE.MeshStandardMaterial({ color: 0xd9a838, roughness: 0.42 });
      const lidMat = new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.4 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.26), boxMat);
      g.add(box);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.28), lidMat);
      lid.position.y = 0.2;
      g.add(lid);
      break;
    }

    case 'banana-peel': {
      const peelMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.62 });
      const stemMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.85 });
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.22, 0),
          new THREE.Vector3(Math.cos(angle) * 0.16, 0.04, Math.sin(angle) * 0.16),
          new THREE.Vector3(Math.cos(angle) * 0.28, -0.18, Math.sin(angle) * 0.28),
        ]);
        const petal = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.045, 8, false), peelMat);
        g.add(petal);
      }
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.048, 0.14, 10), stemMat);
      stem.position.y = 0.26;
      g.add(stem);
      break;
    }

    case 'coffee-grounds': {
      const filter = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.34, 18, 1, true),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.92, side: THREE.DoubleSide })
      );
      filter.rotation.x = Math.PI;
      g.add(filter);
      const mound = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 1),
        new THREE.MeshStandardMaterial({ color: primary, roughness: 0.98 })
      );
      mound.scale.set(1.1, 0.55, 1.1);
      mound.position.y = 0.14;
      g.add(mound);
      break;
    }

    case 'apple-core': {
      const flesh = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.72 });
      const skin = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.45 });
      const corePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.14, 0.03),
        new THREE.Vector2(0.06, 0.18),
        new THREE.Vector2(0.055, 0.28),
        new THREE.Vector2(0.15, 0.42),
        new THREE.Vector2(0, 0.44),
      ];
      const core = new THREE.Mesh(new THREE.LatheGeometry(corePts, 18), flesh);
      core.position.y = -0.22;
      g.add(core);
      const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), skin);
      topCap.scale.y = 0.42;
      topCap.position.y = 0.2;
      g.add(topCap);
      const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 10), skin);
      botCap.scale.y = 0.38;
      botCap.position.y = -0.2;
      g.add(botCap);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.02, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0x4d3423, roughness: 0.9 })
      );
      stem.position.y = 0.29;
      stem.rotation.z = 0.22;
      g.add(stem);
      break;
    }

    case 'veg-trimmings': {
      const greenMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.75 });
      const carrotMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.65 });
      for (let i = 0; i < 4; i++) {
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.07), greenMat);
        stalk.position.set((i - 1.5) * 0.07, (i % 2) * 0.06, (i % 2 === 0 ? 1 : -1) * 0.08);
        stalk.rotation.set(0.2 * i, 0.4 * i, 0.15);
        g.add(stalk);
      }
      for (let i = 0; i < 3; i++) {
        const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.05, 14), carrotMat);
        slice.position.set((i - 1) * 0.12, 0.1, (i - 1) * 0.05);
        slice.rotation.x = 0.6;
        g.add(slice);
      }
      break;
    }

    case 'eggshells': {
      const shellMat = new THREE.MeshStandardMaterial({
        color: primary,
        roughness: 0.66,
        side: THREE.DoubleSide,
      });
      const positions = [
        [-0.12, 0, 0.05, 0.3],
        [0.12, -0.02, -0.04, -0.5],
        [0.02, 0.04, 0.12, 0.9],
      ];
      positions.forEach(([px, py, pz, rx]) => {
        const half = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
          shellMat
        );
        half.position.set(px, py, pz);
        half.rotation.set(Math.PI + rx, rx * 1.4, 0);
        g.add(half);
      });
      break;
    }

    case 'cooked-rice': {
      const riceMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.85 });
      const bowlMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.72 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.09, 18), bowlMat);
      base.position.y = -0.1;
      g.add(base);
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), riceMat);
      mound.scale.y = 0.72;
      mound.position.y = -0.02;
      g.add(mound);
      for (let i = 0; i < 6; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), riceMat);
        const a = (i / 6) * Math.PI * 2;
        puff.position.set(Math.cos(a) * 0.11, 0.05, Math.sin(a) * 0.11);
        g.add(puff);
      }
      break;
    }

    case 'orange-peels': {
      const rindMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.55 });
      for (let i = 0; i < 2; i++) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.16, 0.048, 10, 18, Math.PI * 1.4),
          rindMat
        );
        arc.rotation.set(0.5 + i * 0.8, i * 1.4, 0.3);
        arc.position.y = i * 0.08 - 0.03;
        g.add(arc);
      }
      break;
    }

    case 'tea-leaves': {
      const leafMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.92 });
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), leafMat);
      mound.scale.set(1.2, 0.58, 1.05);
      g.add(mound);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.02, 0.08),
          new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.88 })
        );
        blade.position.set((i - 1.5) * 0.06, 0.09, (i % 2 === 0 ? 1 : -1) * 0.06);
        blade.rotation.set(0.3, i * 0.8, 0.25);
        g.add(blade);
      }
      break;
    }

    case 'stale-bread': {
      const crustMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.88 });
      const crumbMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.94 });
      for (let i = 0; i < 2; i++) {
        const slice = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, 0.34), crustMat);
        slice.add(outer);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.28), crumbMat);
        slice.add(inner);
        slice.position.set(i * 0.04 - 0.02, i * 0.085 - 0.04, 0);
        slice.rotation.y = i * 0.28 - 0.14;
        g.add(slice);
      }
      break;
    }

    case 'leaf-clippings': {
      const green = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.72, side: THREE.DoubleSide });
      const twig = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.88 });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.44, 8), twig);
      stem.rotation.z = 0.65;
      g.add(stem);
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), green);
        leaf.scale.set(1.5, 0.68, 1);
        const angle = (i / 5) * Math.PI * 1.6 - 0.8;
        leaf.position.set(Math.cos(angle) * 0.14, (i - 2) * 0.05, Math.sin(angle) * 0.12);
        leaf.rotation.set(0.5, angle, 0.3);
        g.add(leaf);
      }
      break;
    }

    case 'light-bulb': {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xfff7dc,
        roughness: 0.14,
        metalness: 0.05,
        transparent: true,
        opacity: 0.82,
        emissive: 0xffd578,
        emissiveIntensity: 0.28,
        clearcoat: 1.0,
      });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.28, metalness: 0.88 });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), glassMat);
      globe.position.y = 0.09;
      g.add(globe);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.14, 16), glassMat);
      neck.position.y = -0.08;
      g.add(neck);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.13, 16), brassMat);
      base.position.y = -0.2;
      g.add(base);
      break;
    }

    case 'spray-can': {
      const canMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.28, metalness: 0.82 });
      const capMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.38, metalness: 0.12 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.44, 20), canMat);
      g.add(body);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), canMat);
      dome.position.y = 0.22;
      g.add(dome);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.09, 14), capMat);
      nozzle.position.y = 0.32;
      g.add(nozzle);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.025), new THREE.MeshStandardMaterial({ color: 0xf4f7f9, roughness: 0.4 }));
      tip.position.set(0.03, 0.35, 0);
      g.add(tip);
      break;
    }

    case 'shoe': {
      const soleMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.78 });
      const upperMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.68 });
      const accentMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.48 });
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.22), soleMat);
      sole.position.y = -0.1;
      g.add(sole);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.19), upperMat);
      body.position.set(-0.04, 0.01, 0);
      g.add(body);
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), accentMat);
      toe.scale.set(1.25, 0.72, 0.95);
      toe.position.set(0.16, -0.02, 0);
      g.add(toe);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.17), accentMat);
      cuff.position.set(-0.15, 0.12, 0);
      g.add(cuff);
      break;
    }

    case 'clothing': {
      const fabricMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.94 });
      const foldMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.92 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.36), fabricMat);
      g.add(torso);
      const topLayer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.32), foldMat);
      topLayer.position.set(0.02, 0.07, 0.01);
      topLayer.rotation.y = 0.08;
      g.add(topLayer);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.24), fabricMat);
      sleeve.position.set(-0.18, 0.03, -0.05);
      sleeve.rotation.z = 0.25;
      g.add(sleeve);
      break;
    }

    case 'plate-dish': {
      const dishMat = new THREE.MeshStandardMaterial({ color: 0xecf0f3, roughness: 0.42, side: THREE.DoubleSide });
      const rimMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.48 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.045, 24), dishMat);
      g.add(base);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 10, 24), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.022;
      g.add(rim);
      break;
    }

    case 'disposable-cup': {
      const cupMat = new THREE.MeshStandardMaterial({ color: 0xf1e8dc, roughness: 0.85, side: THREE.DoubleSide });
      const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x8f623d, roughness: 0.9 });
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.095, 0.36, 20), cupMat);
      g.add(cup);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.112, 0.15, 20, 1, true), sleeveMat);
      sleeve.position.y = -0.01;
      g.add(sleeve);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.015, 10, 22), cupMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.18;
      g.add(rim);
      break;
    }

    case 'plastic-bag': {
      const bagMat = new THREE.MeshPhysicalMaterial({
        color: primary,
        roughness: 0.32,
        transparent: true,
        opacity: 0.72,
        clearcoat: 0.5,
      });
      const pouch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), bagMat);
      pouch.scale.set(1.1, 0.95, 0.72);
      pouch.position.y = -0.04;
      g.add(pouch);
      const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI), bagMat);
      handleL.position.set(-0.08, 0.16, 0);
      g.add(handleL);
      const handleR = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI), bagMat);
      handleR.position.set(0.08, 0.16, 0);
      g.add(handleR);
      break;
    }

    case 'pen-marker': {
      const barrelMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.32, metalness: 0.18 });
      const tipMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.28, metalness: 0.72 });
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.52, 16), barrelMat);
      barrel.rotation.z = Math.PI / 3.2;
      g.add(barrel);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.11, 14), tipMat);
      cap.position.set(0.23, 0.15, 0);
      cap.rotation.z = -Math.PI / 5.2;
      g.add(cap);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.018), tipMat);
      clip.position.set(-0.14, -0.03, 0.04);
      clip.rotation.z = 0.58;
      g.add(clip);
      break;
    }

    case 'book-notebook': {
      const coverMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.72 });
      const pageMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.94 });
      const spineMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.65 });
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.44), pageMat);
      g.add(pages);
      const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.46), coverMat);
      topCover.position.y = 0.055;
      g.add(topCover);
      const botCover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.46), coverMat);
      botCover.position.y = -0.055;
      g.add(botCover);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.46), spineMat);
      spine.position.x = -0.185;
      g.add(spine);
      break;
    }

    case 'tire-ring': {
      const ringMat = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.85, metalness: 0.08 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.35, metalness: 0.78 });
      const outer = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 14, 24), ringMat);
      outer.rotation.x = 0.5;
      g.add(outer);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 10, 22), rimMat);
      inner.rotation.x = 0.5;
      g.add(inner);
      break;
    }

    case 'coconut-shell': {
      const huskMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.96, side: THREE.DoubleSide });
      const fleshMat = new THREE.MeshStandardMaterial({ color: 0xf2ece1, roughness: 0.75 });
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        huskMat
      );
      shell.rotation.x = Math.PI;
      g.add(shell);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.024, 10, 20), fleshMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.02;
      g.add(rim);
      break;
    }

    case 'bone-scrap': {
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xe8e0cf, roughness: 0.62 });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.44, 14), boneMat);
      shaft.rotation.z = Math.PI / 2.2;
      g.add(shaft);
      for (const side of [-1, 1]) {
        for (const oz of [-0.04, 0.04]) {
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), boneMat);
          knob.position.set(side * 0.22, side * 0.03, oz);
          g.add(knob);
        }
      }
      break;
    }

    case 'phone-device': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x262c32, roughness: 0.3, metalness: 0.78 });
      const screenMat = new THREE.MeshPhysicalMaterial({
        color: 0x182530,
        roughness: 0.08,
        metalness: 0.2,
        clearcoat: 1.0,
        emissive: 0x24465c,
        emissiveIntensity: 0.25,
      });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.48, 0.045), bodyMat);
      slab.rotation.x = -0.35;
      g.add(slab);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.42, 0.01), screenMat);
      screen.position.set(0, 0.008, 0.025);
      screen.rotation.x = -0.35;
      g.add(screen);
      const cam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.018), new THREE.MeshStandardMaterial({ color: 0x111518, metalness: 0.85, roughness: 0.2 }));
      cam.position.set(-0.06, 0.14, -0.026);
      cam.rotation.x = -0.35;
      g.add(cam);
      break;
    }

    case 'mask-ppe': {
      const maskMat = new THREE.MeshStandardMaterial({ color: 0x9bd1e8, roughness: 0.88 });
      const strapMat = new THREE.MeshStandardMaterial({ color: 0xeaf2f7, roughness: 0.72 });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.055), maskMat);
      g.add(pad);
      const pleat1 = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.02, 0.062), strapMat);
      pleat1.position.y = 0.05;
      g.add(pleat1);
      const pleat2 = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.02, 0.062), strapMat);
      pleat2.position.y = -0.05;
      g.add(pleat2);
      const loopL = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 16, Math.PI), strapMat);
      loopL.position.set(-0.18, 0, 0);
      loopL.rotation.z = Math.PI / 2;
      g.add(loopL);
      const loopR = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 16, Math.PI), strapMat);
      loopR.position.set(0.18, 0, 0);
      loopR.rotation.z = -Math.PI / 2;
      g.add(loopR);
      break;
    }

    case 'cutlery-fork': {
      const metalMat = new THREE.MeshStandardMaterial({ color: 0xcad3db, roughness: 0.22, metalness: 0.9 });
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.04), metalMat);
      handle.position.x = -0.08;
      handle.rotation.z = 0.25;
      g.add(handle);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), metalMat);
      bowl.scale.set(1.25, 0.3, 0.85);
      bowl.position.set(0.14, 0.06, 0);
      bowl.rotation.z = 0.25;
      g.add(bowl);
      break;
    }

    case 'wire-coil': {
      const wireMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.42, metalness: 0.38 });
      const copperMat = new THREE.MeshStandardMaterial({ color: 0xc47e45, roughness: 0.3, metalness: 0.85 });
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17 + i * 0.02, 0.022, 8, 24), wireMat);
        ring.rotation.set(0.6 + i * 0.3, i * 0.5, 0.2);
        ring.position.y = (i - 1) * 0.035;
        g.add(ring);
      }
      const end = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), copperMat);
      end.position.set(0.22, 0.08, 0.05);
      end.rotation.z = 0.9;
      g.add(end);
      break;
    }

    case 'bucket-drum': {
      const pailMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.42, metalness: 0.12 });
      const handleMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.32, metalness: 0.65 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 20), pailMat);
      g.add(body);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.02, 10, 22), pailMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.18;
      g.add(rim);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 8, 20, Math.PI), handleMat);
      handle.position.y = 0.16;
      handle.rotation.x = 0.45;
      g.add(handle);
      break;
    }

    case 'shard-glass': {
      const shardMat = new THREE.MeshPhysicalMaterial({
        color: 0xcbe8f2,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.78,
        clearcoat: 1.0,
      });
      const configs = [
        [0, 0.02, 0, 0.22, 0.28, 0.03, 0.4, 0.3, -0.3],
        [-0.12, -0.05, 0.08, 0.18, 0.22, 0.03, -0.5, 0.9, 0.4],
        [0.14, 0.06, -0.05, 0.15, 0.2, 0.03, 0.8, -0.4, 0.7],
      ];
      configs.forEach(([px, py, pz, sx, sy, sz, rx, ry, rz]) => {
        const piece = new THREE.Mesh(new THREE.ConeGeometry(sx, sy, 3), shardMat);
        piece.scale.set(1, 1, sz / sx + 0.15);
        piece.position.set(px, py, pz);
        piece.rotation.set(rx, ry, rz);
        g.add(piece);
      });
      break;
    }

    case 'custom-parcel':
    default: {
      const parcel = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 1),
        new THREE.MeshStandardMaterial({
          color: primary,
          roughness: 0.32,
          metalness: 0.35,
        })
      );
      g.add(parcel);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.028, 10, 22),
        new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.25, metalness: 0.7 })
      );
      g.add(band);
      break;
    }
  }

  g.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return g;
}
