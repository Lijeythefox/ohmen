export const machines = [
  {
    name: "Idle",
    slug: "idle",
    head: "with the Lamp head",
    line: "A desk lamp on an arm, designed to act alive without a face.",
    story: [
      "Idle is the arm. The Lamp is the head it wears: a warm 10 W light with a small camera looking down the same line, so the light is meant to follow your hands.",
      "When nothing's happening it's designed to breathe, look round now and then, and droop to sleep when you leave. No face, no screen, no voice. The plan is for it to seem alive from the way it moves.",
      "The gold collar at the wrist is where heads twist on and off: a quarter turn, then a pull. Lamp is the first head.",
      "A dock is meant to let Idle change heads by itself. Its base drops into a steel plate with two cups. Idle pushes the head it's wearing into the empty cup, and the cup turns it a quarter turn, like the click on a pen, so Idle can pull away without it. There's no motor in the dock. The other cup holds Grip, a second head with soft fingers, which is only a first shape so far.",
    ],
    specs: [
      ["Arm", "Four joints: base, shoulder, elbow and wrist"],
      ["Reach", "About 313 mm from the base to the front of the lamp"],
      ["Light", "10 W warm white, behind a 60° lens"],
      ["Eye", "A small camera and a microphone in the head"],
      ["Weight", "About 1.5 kg by the model, more than half of it in the base"],
      ["Gold", "The collar, and nothing else"],
    ],
    catches: [
      "Slow. Not silent. Hobby servos hum, and they can't feel how hard they're pushing, so it's designed to move gently.",
      "The lamp head is designed to run at about 55 °C. It says so underneath.",
      "It's meant to listen for one word, trained on your voice. It will probably miss you when you have a cold.",
      "The elbow and wrist can pinch. It's not for children.",
      "The dock is a first shape. How the cups click round hasn't been worked out, and nobody knows yet if Idle can line up closely enough to use it. The plate is about 40 cm across.",
    ],
    status: "Designed and modelled on a computer. Not built yet.",
    pictures: [
      { file: "idle_hero", alt: "Idle on concrete: a black arm on an eight-sided base, with the lamp head on a gold collar." },
      { file: "idle_lamp", alt: "Closer view of Idle's wrist, the gold collar and the eight-sided lamp head." },
      { file: "lamp_face", alt: "The lamp head from below, with the round lens in the middle." },
      { file: "idle_dock", alt: "Idle on its dock: a steel plate round the base with a cup on each side. The left cup holds the Grip head and the right one is empty." },
    ],
  },
  {
    name: "Witness",
    slug: "witness",
    line: "A camera over your bench that keeps the last minute. Press gold to save it.",
    story: [
      "It's designed to record all the time into a one-minute loop and keep none of it. When something pops, you press the gold button, and it saves that minute and the next ten seconds.",
      "The screen and wheel on the base are for going through the clip frame by frame, right there. Plug it into a computer and it's meant to show up as a drive. No app, no account.",
      "A shutter swings over the lens for when you want it blind.",
    ],
    specs: [
      ["Camera", "Raspberry Pi Camera Module 3 Wide, on a Pi Zero 2 W"],
      ["Designed to keep", "The last 60 seconds, and 10 more after you press"],
      ["Screen", "2.8 inch, 320 × 240, with a wheel beside it"],
      ["Boom", "16 mm aluminium tube on a desk clamp, with the camera about 450 mm above the desk"],
      ["Base", "136 × 66 × 34 mm"],
      ["Gold", "The save button, and nothing else"],
    ],
    catches: [
      "It keeps one minute. If you notice later than that, it's gone.",
      "It films 30 frames a second, and a spark can be over in one.",
      "It should take about 25 seconds to start. A bang before then isn't in the loop.",
      "The microphone is meant to save a clip by itself when something bangs. It might also save one when you drop a screwdriver, and how touchy it is gets set in the first test.",
    ],
    status: "Designed and modelled on a computer. Not built yet. The reading on the screen is made up.",
    pictures: [
      { file: "witness_hero", alt: "Witness: a camera hanging from a black boom clamped to the desk, with its base beside it." },
      { file: "witness_base", alt: "The Witness base, with a small screen, a gold button and a silver wheel." },
      { file: "witness_camera", alt: "The Witness camera head on its ball mount, under the end of the boom." },
    ],
  },
  {
    name: "Raptor",
    slug: "raptor",
    line: "A two-legged walking kit that falls over, and is open so you can fix that.",
    story: [
      "About 355 mm tall, with carbon rods for bones, a low-poly shell and a tail it's designed to balance with. Each leg has three motors, two at the hip and one at the knee, and the tail has two.",
      "It's meant to come with two ways to walk: a scripted step that should work on a table from day one, and a walk learned in simulation, which is the interesting part. The simulation files come with it, so you can teach it again.",
      "It's a kit for someone who wants to spend a few weekends building it.",
    ],
    specs: [
      ["Height", "About 355 mm to the top of the head"],
      ["Motors", "8 servos: 3 in each leg, 2 in the tail"],
      ["Brain", "ESP32-S3, with a motion sensor"],
      ["Battery", "2S LiPo, 2200 mAh"],
      ["Weight", "Designed for about 1.1 kg with the battery"],
    ],
    catches: [
      "It falls over. Catch it the first ten times.",
      "Building one is planned at about 15 hours, after about 18 hours of printing.",
      "It's expected to sound like a sewing machine, and the battery is planned to last about 15 minutes of walking.",
      "The learned walk might never be good. The scripted walk is there so it still walks if it isn't.",
    ],
    status: "Designed on a computer, with a simulation to teach it in. Not built yet.",
    pictures: [{ file: "raptor_hero", alt: "Raptor on concrete: a black two-legged robot leaning forward, with a long tail out behind." }],
  },
];

export const family = { file: "family_hero", alt: "Witness, Idle and Raptor together on concrete." };
