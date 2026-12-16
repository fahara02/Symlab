/**
 * Tonight's calls. Positions are in nautical miles from the station: x to the east, y to the north.
 * `needs` is the right order: "lifeboat", "tug" or "log" (nobody needs to go).
 */

export const LANDMARKS = [
  { name: "Gull Rock", x: -3, y: -6.5 },
  { name: "Black Tooth", below: true, x: -4, y: 6.4 },
  { name: "The Sow", x: -8.2, y: 1 },
];

export const SHIPS = [
  {
    name: "Marigold",
    kind: "trawler",
    pitch: 0.2,
    x: -5.2,
    y: -3,
    needs: "tug",
    message:
      "Relay Zero, this is the trawler Marigold. Engine has stopped and we are drifting. Bearing two four zero from you, six miles. Everyone is well and the tea is hot.",
    good: "Towed home, tea still warm.",
    wrongBoat: "The lifeboat cannot tow. They waited for morning.",
  },
  {
    name: "Petrel",
    kind: "yacht",
    pitch: 0.65,
    x: -3.76,
    y: 1.37,
    needs: "lifeboat",
    message:
      "Yacht Petrel. We hit something and the water is over the floorboards. Two of us. Bearing two nine zero, four miles. Please be quick.",
    good: "Both aboard the lifeboat, wet and talking.",
    wrongBoat: "The tug is slow. A fishing boat got there first.",
  },
  {
    name: "Saint Olave",
    kind: "ferry",
    pitch: 0.4,
    x: -3,
    y: -7.5,
    needs: "log",
    message:
      "Good evening, Relay Zero. Ferry Saint Olave, on time for once. One mile south of Gull Rock, all well, nothing to report.",
    good: "Logged. She docked on time.",
    wrongBoat: "The ferry was surprised to be rescued.",
  },
  {
    name: "Brannock",
    kind: "coaster",
    pitch: 0.9,
    x: -4.95,
    y: 4.95,
    needs: "lifeboat",
    message:
      "Coaster Brannock. The cargo has shifted and she is lying right over. Three of us are in the raft, north-west of you, seven miles. We can see your light.",
    good: "Three out of the raft, all of them singing.",
    wrongBoat: "The tug took an hour. The raft was cold.",
  },
  {
    name: "Old Comfort",
    kind: "barge",
    pitch: 0.1,
    x: -3,
    y: 6.4,
    needs: "tug",
    message:
      "Barge Old Comfort here. The tow line has parted and we are loose, one mile east of Black Tooth. No one is hurt, but the rocks are getting bigger.",
    good: "Back on a line, clear of the rocks.",
    wrongBoat: "Too heavy for the lifeboat. She lost some paint.",
  },
  {
    name: "Button",
    kind: "dinghy",
    pitch: 0.55,
    x: -7.7,
    y: 1,
    needs: "lifeboat",
    message:
      "Hello? This is Button. I am nine. Dad says the boat is fine but it is not fine. We are half a mile east of the Sow. I can see the light on it.",
    good: "Home. Button steered the lifeboat for a bit.",
    wrongBoat: "The tug came. Button wanted the lifeboat, and so did Dad.",
  },
];
