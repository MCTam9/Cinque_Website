import { type SchemaTypeDefinition } from 'sanity';

// Objects
import { stoneSpec } from './objects/stoneSpec';
import { variant } from './objects/variant';
import { pageBuilderBlocks } from './objects/blocks';

// Documents
import { product } from './documents/product';
import { drop } from './documents/drop';
import { order } from './documents/order';
import { press } from './documents/press';
import { page } from './documents/page';
import { homePage } from './documents/homePage';
import { studioPage } from './documents/studioPage';
import { siteSettings } from './documents/siteSettings';
import { ringSizeGuide } from './documents/ringSizeGuide';
import { stripeEvent } from './documents/stripeEvent';
import { abandonedCheckout, cartReminder, reminderOptOut } from './documents/abandonedCheckout';
import { bespokeOrder } from './documents/bespokeOrder';
import { announcement } from './documents/announcement';
import { enquiry } from './documents/enquiry';

export const schemaTypes: SchemaTypeDefinition[] = [
  // objects
  stoneSpec,
  variant,
  ...pageBuilderBlocks,
  // documents
  product,
  drop,
  order,
  press,
  page,
  homePage,
  studioPage,
  siteSettings,
  ringSizeGuide,
  announcement,
  stripeEvent,
  bespokeOrder,
  abandonedCheckout,
  reminderOptOut,
  cartReminder,
  enquiry,
];
