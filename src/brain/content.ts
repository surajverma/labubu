/**
 * Everything the buddy can say from memory. Kept short (it is spoken aloud), kind and
 * suitable for young children. Riddle and quiz answers list every accepted word.
 */

export const JOKES: string[] = [
  'Why did the teddy bear skip dessert? Because it was already stuffed!',
  'What do you call a sleeping dinosaur? A dino-snore!',
  'Why can’t a nose be twelve inches long? Because then it would be a foot!',
  'What do you call a bear with no teeth? A gummy bear!',
  'Why did the cookie go to the doctor? It was feeling crummy!',
  'What has ears but cannot hear? A cornfield!',
  'Why do bees have sticky hair? Because they use honeycombs!',
  'What do you call a fish with no eyes? A fsh!',
  'Why was the math book sad? It had too many problems!',
  'What did the ocean say to the beach? Nothing, it just waved!',
  'Why don’t eggs tell jokes? They’d crack each other up!',
  'What do clouds wear under their clothes? Thunderwear!',
  'What do you call a cow that plays the guitar? A moo-sician!',
  'Why did the banana go to the doctor? It wasn’t peeling well!',
  'What kind of tree fits in your hand? A palm tree!',
  'Why did the frog take the bus to work? His car got toad!',
  'What do you call a dog magician? A labracadabrador!',
  'Why are fish so smart? Because they live in schools!',
  'What did one plate say to the other? Dinner is on me!',
  'How do you make an octopus laugh? With ten-tickles!',
  'What do you call a sleepy bull? A bulldozer!',
  'Why did the scarecrow win a prize? He was outstanding in his field!',
  'What do elves learn in school? The elf-abet!',
  'What is a cat’s favourite colour? Purr-ple!',
  'Why did the toy blind box giggle? Because it had a surprise inside!',
];

export interface Riddle {
  q: string;
  /** Any of these words in the reply counts as right. */
  a: string[];
  say: string;
}

export const RIDDLES: Riddle[] = [
  { q: 'What has hands but can’t clap?', a: ['clock', 'watch'], say: 'A clock!' },
  { q: 'What gets wetter the more it dries?', a: ['towel'], say: 'A towel!' },
  { q: 'What has a neck but no head?', a: ['bottle'], say: 'A bottle!' },
  { q: 'What has keys but can’t open any doors?', a: ['piano', 'keyboard'], say: 'A piano!' },
  {
    q: 'What goes up but never comes down?',
    a: ['age', 'birthday', 'old'],
    say: 'Your age!',
  },
  { q: 'What has one eye but cannot see?', a: ['needle'], say: 'A needle!' },
  { q: 'What can you catch but not throw?', a: ['cold', 'sneeze'], say: 'A cold!' },
  {
    q: 'What has lots of teeth but can’t bite?',
    a: ['comb', 'zip', 'zipper', 'saw'],
    say: 'A comb!',
  },
  { q: 'What is full of holes but still holds water?', a: ['sponge'], say: 'A sponge!' },
  { q: 'What has a face and two hands, and goes tick tock?', a: ['clock'], say: 'A clock!' },
  {
    q: 'What runs but never walks, and has a bed but never sleeps?',
    a: ['river', 'stream'],
    say: 'A river!',
  },
  {
    q: 'I am yellow, I shine in the day and hide at night. What am I?',
    a: ['sun'],
    say: 'The sun!',
  },
  { q: 'What has four legs but can’t walk?', a: ['table', 'chair'], say: 'A table!' },
  { q: 'What do you have to break before you can use it?', a: ['egg'], say: 'An egg!' },
  {
    q: 'What can fill a room but takes up no space?',
    a: ['light', 'air'],
    say: 'Light!',
  },
];

export interface QuizQ {
  q: string;
  a: string[];
  say: string;
}

export const QUIZ: QuizQ[] = [
  { q: 'How many legs does a spider have?', a: ['8', 'eight'], say: 'Eight legs!' },
  { q: 'What colour is the sky on a sunny day?', a: ['blue'], say: 'Blue!' },
  { q: 'How many days are in a week?', a: ['7', 'seven'], say: 'Seven days!' },
  { q: 'What do bees make?', a: ['honey'], say: 'Honey!' },
  { q: 'What animal says moo?', a: ['cow', 'cows'], say: 'A cow!' },
  { q: 'How many wheels does a bicycle have?', a: ['2', 'two'], say: 'Two wheels!' },
  { q: 'What is frozen water called?', a: ['ice'], say: 'Ice!' },
  { q: 'Which planet do we live on?', a: ['earth'], say: 'Earth!' },
  { q: 'What colour do you get when you mix blue and yellow?', a: ['green'], say: 'Green!' },
  { q: 'How many sides does a triangle have?', a: ['3', 'three'], say: 'Three sides!' },
  { q: 'What is the biggest animal in the ocean?', a: ['whale'], say: 'The blue whale!' },
  {
    q: 'What do caterpillars turn into?',
    a: ['butterfly', 'butterflies', 'moth'],
    say: 'Butterflies!',
  },
  { q: 'How many months are in a year?', a: ['12', 'twelve'], say: 'Twelve months!' },
  {
    q: 'What do plants need from the sky to grow?',
    a: ['sun', 'sunlight', 'rain', 'light'],
    say: 'Sunlight and rain!',
  },
  { q: 'Which animal is known for its long neck?', a: ['giraffe'], say: 'A giraffe!' },
];

export const FACTS: string[] = [
  'Octopuses have three hearts!',
  'A group of flamingos is called a flamboyance.',
  'Honey never goes bad. People found honey in old tombs that was still good to eat!',
  'Sea otters hold hands when they sleep so they don’t drift apart.',
  'A day on Venus is longer than a year on Venus!',
  'Butterflies taste with their feet.',
  'Cows have best friends and get sad when they are apart.',
  'The moon has moonquakes, a bit like earthquakes.',
  'Koalas sleep up to twenty hours a day. That’s a lot of naps!',
  'Snails can sleep for three years!',
  'A blue whale’s heart is as big as a small car.',
  'Penguins give pebbles to the penguin they like.',
  'Bananas are berries, but strawberries are not!',
  'Some turtles can breathe through their bottoms!',
  'Your nose can remember fifty thousand different smells.',
  'Owls can’t move their eyes, so they turn their whole head instead.',
  'Starfish don’t have brains, but they do have lots of arms.',
  'There are more stars in space than grains of sand on all the beaches on Earth.',
  'Hummingbirds can fly backwards!',
  'Rabbits do happy jumps called binkies.',
];

export const WOULD_YOU_RATHER: string[] = [
  'Would you rather fly like a bird or swim like a fish?',
  'Would you rather have a pet dragon or a pet unicorn?',
  'Would you rather eat ice cream for breakfast or pancakes for dinner?',
  'Would you rather be as tiny as a mouse or as big as a giraffe?',
  'Would you rather live in a treehouse or in a castle?',
  'Would you rather be able to talk to animals or be invisible?',
  'Would you rather jump in puddles or roll down a grassy hill?',
  'Would you rather visit the moon or the bottom of the sea?',
];

/** Story templates: {name} = buddy, {home} = where it lives, {thing} = its favourite thing. */
export const STORIES: string[] = [
  'Once upon a time, {name} found a tiny glowing seed in the {home}. {name} watered it every day, and one morning it grew into a tree full of rainbow fruit! {name} shared the fruit with every friend, and they all had a picnic. The end!',
  'One night in the {home}, {name} heard a little sniffle. It was a lost star that had fallen from the sky! {name} used a {thing} to make a ladder of giggles, and the star climbed all the way home. Now it winks at {name} every night. The end!',
  'One sunny day, {name} decided to bake the biggest cake ever. It was so big it wobbled out the door and rolled around the {home}! Everyone chased it, laughing, until it stopped by the pond, and they ate it together. The end!',
  'In the {home} lived a shy little cloud. {name} told the cloud a joke, and the cloud laughed so hard it rained sparkles. From that day on, the cloud and {name} were best friends. The end!',
];

/** Opposites the buddy knows. */
export const OPPOSITES: Record<string, string> = {
  hot: 'cold',
  big: 'small',
  up: 'down',
  happy: 'sad',
  fast: 'slow',
  day: 'night',
  open: 'closed',
  wet: 'dry',
  loud: 'quiet',
  tall: 'short',
  light: 'dark',
  in: 'out',
  left: 'right',
  full: 'empty',
  old: 'new',
  hard: 'soft',
  early: 'late',
  sweet: 'sour',
  push: 'pull',
  near: 'far',
};

export const ANIMAL_SOUNDS: Record<string, string> = {
  cow: 'Moo!',
  dog: 'Woof woof!',
  cat: 'Meow!',
  duck: 'Quack quack!',
  pig: 'Oink oink!',
  sheep: 'Baa!',
  horse: 'Neigh!',
  lion: 'Roar!',
  owl: 'Hoo hoo!',
  frog: 'Ribbit!',
  chicken: 'Cluck cluck!',
  rooster: 'Cock-a-doodle-doo!',
  bee: 'Bzzzz!',
  snake: 'Hissss!',
  mouse: 'Squeak squeak!',
  monkey: 'Ooh ooh ah ah!',
  elephant: 'Pawoo! That’s my best elephant trumpet!',
  goat: 'Meh-eh-eh!',
  bird: 'Tweet tweet!',
  wolf: 'Awoooo!',
};

export const COLOR_MIX: [string, string, string][] = [
  ['red', 'blue', 'purple'],
  ['red', 'yellow', 'orange'],
  ['blue', 'yellow', 'green'],
  ['red', 'white', 'pink'],
  ['black', 'white', 'grey'],
  ['blue', 'white', 'light blue'],
];

/** Words the buddy won't repeat back (kept short; it just asks for kind words). */
export const UNKIND = [
  'stupid',
  'idiot',
  'dumb',
  'shut up',
  'ugly',
  'crap',
  'shit',
  'fuck',
  'bitch',
];
