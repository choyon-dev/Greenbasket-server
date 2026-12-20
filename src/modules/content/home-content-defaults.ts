import type { HomeContent } from './home-content.model.js';

/**
 * The home page of a new store. It promises only what the shop really does, and the store can
 * change all of it in the dashboard.
 */
export const HOME_CONTENT_DEFAULTS: Pick<
  HomeContent,
  'heroSlides' | 'sections' | 'benefits' | 'orderSteps' | 'assistantQuestions'
> = {
  heroSlides: [
    {
      heading: 'Pick your groceries. Watch the bag fill up.',
      text: 'Tap anything you like. We bring it to your door, and you can pay in cash.',
      imageUrl: null,
      imageAlt: '',
      buttonLabel: 'Shop now',
      link: '/shop',
    },
  ],
  sections: [
    { key: 'categories', heading: 'Shop by category', isVisible: true },
    { key: 'featured', heading: 'Featured products', isVisible: true },
    { key: 'offers', heading: 'Special offers', isVisible: true },
    { key: 'order_steps', heading: 'How ordering works', isVisible: true },
    { key: 'benefits', heading: 'Why shop with us', isVisible: true },
    { key: 'assistant', heading: 'Not sure what to buy? Ask.', isVisible: true },
  ],
  orderSteps: [
    { title: 'Fill your cart', text: 'Search the shop or browse the categories.' },
    { title: 'Tell us where', text: 'Enter your delivery address and choose how you pay.' },
    { title: 'Follow your order', text: 'Your account shows every step until it is delivered.' },
  ],
  assistantQuestions: [
    'What can I cook for a family of four?',
    'Which breakfast foods do you have?',
    'Help me plan groceries for a week.',
  ],
  benefits: [
    { title: 'Clear prices', text: 'You see discounts and the delivery charge before you order.' },
    { title: 'Cash on delivery', text: 'Pay when your groceries arrive.' },
    { title: 'Real stock', text: 'The shop shows what is available right now.' },
  ],
};
