# Methodology

## Category problem

Category 3 asks for a mini game that Cloud9 can put on an event booth. A fan should understand it quickly, play a short session, and leave the machine ready for the next person.

## Approach

Nightshift is an original night racing game. It does not recreate a Riot Games title, and it does not use Riot names, maps or artwork. GRID esports data is optional for this category and is not used.

The booth loop is:

1. The visitor lands on a start screen with CAR, JET and BOAT.
2. They pick a vehicle, optionally inspect it in the 360° garage, and press START RUN or FREE ROAD.
3. They play with arrow keys or on-screen buttons.
4. The run ends with a finish, a crash recovery, or MENU.
5. The next visitor starts again from the same screen.

Three vehicles keep the booth from feeling like a single repeating lap. Car runs use city circuits with traffic and damage. Jet runs use aerial gates and building collisions. Boat runs use harbour channels and island water. Free Road / Free Ride lets a visitor stay longer if the line is quiet.

The city, vehicles and HUD are original procedural work. Street textures come from Poly Haven CC0 assets listed in `materials/README.md`. Three.js renders the scene in the browser, so a booth laptop only needs a modern browser and a local static server.

## Why this fits a booth

- No install beyond opening a URL or a local folder
- Keyboard or touch controls
- Immediate restart from MENU
- A complete loop: start, play, crash or finish, return to menu

The current race timers can run longer than three minutes on later circuits. For a busy booth, FREE ROAD or the first circuits are the short sessions. Later circuits are there for visitors who want a longer challenge.
