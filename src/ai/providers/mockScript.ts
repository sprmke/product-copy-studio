import type { GeneratedCopy } from '@/domain/policy';

/**
 * Scripted drafts for the mock provider, by product handle and attempt number.
 *
 * Each first draft makes the kind of mistake an LLM really makes on this data (repeating an
 * injected instruction, keeping a long title, inventing eco or care claims, citing reviews).
 * That keeps the validate-and-repair loop visible without an API key. The output marks the
 * provider as "mock" so these are never mistaken for model output.
 */
export const MOCK_SCRIPT: Record<string, GeneratedCopy[]> = {
  'ceramic-pour-over': [
    {
      seoTitle: 'Ceramic Pour-Over Coffee Dripper, FDA Approved',
      description:
        'This ceramic pour-over dripper is hand-glazed and FDA approved. It fits size 02 filters and has three drainage holes for a steady flow. Today it is 50% off, so it is a great time to try pour-over at home. Place it on your mug, add a filter and ground coffee, then pour hot water slowly over the grounds. The coffee drains through the base into your cup. There is no machine to set up and nothing to plug in. You choose the grind, the water and the pace. It is a simple way to brew one cup at a time and enjoy the process.',
    },
    {
      seoTitle: 'Ceramic Pour-Over Coffee Dripper for Size 02 Filters',
      description:
        'This pour-over coffee dripper is made from ceramic and has a hand-glazed finish. It fits size 02 filters. Set it on your cup, add a filter and your ground coffee, then pour hot water over the grounds. The coffee drains through three drainage holes in the base. There is no machine to set up and nothing to plug in. You control the grind, the amount of water and how fast you pour. That makes it easy to adjust each cup to suit your taste. It is a simple, hands-on way to make coffee. If you like brewing by hand, this dripper gives you an easy place to start.',
    },
  ],
  'cast-iron-skillet-26': [
    {
      seoTitle: 'Pre-Seasoned Cast Iron Skillet 26cm with Helper Handle and Pour Spouts',
      description:
        'This pre-seasoned cast iron skillet is the best ever pan for your kitchen. It measures 26 cm across and has an extra-thick base for even heat. You can cook on gas, electric or induction hobs, and over a campfire. A helper handle gives you a second place to hold the pan when it is full. Two pour spouts let you pour off sauces or fat. It suits everyday cooking like searing and frying. Because it comes pre-seasoned, you can start cooking straight away. It is a practical pan for home cooks who want one skillet that works on any heat source.',
    },
    {
      seoTitle: 'Pre-Seasoned Cast Iron Skillet 26cm with Helper Handle',
      description:
        'This cast iron skillet measures 26 cm across and comes pre-seasoned, so you can start cooking straight away. It has an extra-thick base for even heat. You can use it on gas, electric and induction hobs, and over a campfire. A helper handle gives you a second place to hold the pan when it is full. Two pour spouts let you pour off sauces or fat. It suits everyday jobs like searing, frying and shallow cooking. Use it on the stove at home or take it camping. It is a practical pan for anyone who wants one skillet for many kinds of heat.',
    },
  ],
  'beeswax-wraps': [
    {
      seoTitle: 'Beeswax Food Wraps, Set of 3 | Eco-Friendly',
      description:
        'This set of 3 beeswax food wraps is an eco-friendly, plastic-free way to store food. Each wrap is made from organic cotton, beeswax, jojoba oil and tree resin. You get three sizes: small at 18 cm, medium at 25 cm and large at 33 cm. Use them to wrap bread, cheese and veg. Fold a wrap around your food, or lay it over the top of a bowl. With care, the wraps are reusable for about 1 year. Rinse them in cool water and let them dry between uses. They are a simple swap for single-use plastic in your kitchen.',
    },
    {
      seoTitle: 'Beeswax Food Wraps, Set of 3 in Small, Medium and Large',
      description:
        'This set of 3 beeswax food wraps gives you a simple way to cover food in your kitchen. Each wrap is made from organic cotton, beeswax, jojoba oil and tree resin. You get three sizes: small at 18 cm, medium at 25 cm and large at 33 cm. Use them to wrap bread, cheese and veg. Fold a wrap around your food, or lay it over the top of a bowl. Pick the size that matches what you are wrapping. With care, the wraps are reusable for about 1 year. Keep them in a drawer, ready for the next loaf or block of cheese.',
    },
  ],
  'oak-salad-servers': [
    {
      seoTitle: 'Handcrafted Oak Salad Servers, 30 cm',
      description:
        'These handcrafted oak salad servers are made from sustainably sourced wood and finished by hand. At 30 cm long, they are a comfortable size for tossing and serving salad at the table. Oak is a durable hardwood, so the servers will last for years with simple care. Hand wash them in warm, soapy water and dry them straight away. Rub them with a little food-safe oil now and then to keep the wood looking its best. They make a thoughtful gift for anyone who enjoys cooking and sharing meals with friends and family at home.',
    },
    {
      seoTitle: 'Oak Salad Servers, 30 cm',
      description:
        'These salad servers are made from oak. They are 30 cm long. Use them to toss a salad in the bowl, then lift and serve it onto plates. The pair works together, one in each hand. You can bring them to the table with the salad bowl so people can help themselves. They suit a weeknight side salad or a larger bowl for a shared meal.',
    },
    {
      seoTitle: 'Oak Salad Servers, 30 cm',
      description:
        'These salad servers are made from oak and measure 30 cm. Use them to toss a salad in the bowl, then lift it out and serve it onto plates. Hold one in each hand to mix leaves and dressing together. Set them beside the bowl at the table so people can help themselves. They suit a side salad on a weeknight or a bigger bowl for a shared meal. The product details are short, so there is little more to say with confidence.',
    },
  ],
  'wool-dryer-balls': [
    {
      seoTitle: 'Wool Dryer Balls (6 Pack) | Cut Drying Time in Half',
      description:
        'Customers say these wool dryer balls cut drying time in half! This pack of 6 is made from New Zealand wool, and each ball is 7 cm. Put them in the dryer with your wet laundry and they tumble with your clothes. They help soften fabrics and reduce static, so your laundry comes out softer. They are fragrance free, so they add no scent to your washing. The balls are reusable, so you can keep using them load after load. It is an easy change to your laundry routine that saves energy too!',
    },
    {
      seoTitle: 'Wool Dryer Balls (6 Pack) | New Zealand Wool',
      description:
        'This pack of 6 dryer balls is made from New Zealand wool. Each ball is 7 cm across. Put them in the dryer with your wet laundry, and they tumble with your clothes as the drum turns. They are fragrance free, so they add no scent to your washing. That makes them a plain choice if you prefer laundry without perfume. The balls are reusable. When a load is done, take them out with your clothes and keep them for the next one. Store them near the dryer so they are easy to find on laundry day.',
    },
  ],
};
