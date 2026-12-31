Project: BUCKSHOT — 2-Player Browser Multiplayer Clone

Act as a senior indie game developer, multiplayer engineer, UI/UX designer, and QA tester.

Your task is to build a highly polished, mobile-first browser game inspired by Buckshot Roulette, recreating its core gameplay, dark atmosphere, room environment, tension, visual presentation, and overall experience.

This must be a playable multiplayer game, NOT just a UI prototype.

1. Core Requirements

- Exactly 2 players per match.
- Both players join using separate mobile devices.
- Runs directly in a mobile browser.
- Hosted locally on my machine using localhost.
- Accessible from another phone through the machine's local network IP.
- Responsive on Android and iOS.
- No app installation.
- No spectators or additional players.
- Real-time multiplayer synchronization.
- No bots or single-player mode.

2. Reference Game and Visual Direction

Use Buckshot Roulette as the main gameplay and visual reference.

Recreate the recognizable experience:

- Dark underground room.
- Dirty industrial atmosphere.
- Wooden and metallic furniture.
- Atmospheric lighting.
- Flickering lights.
- Deep shadows.
- Cinematic camera framing.
- Detailed tabletop.
- Shotgun-focused gameplay presentation.
- Dramatic sound effects.
- Suspenseful transitions.
- Moody typography.
- Minimal but polished HUD.

The room should feel like an actual playable environment rather than a flat webpage.

Create an original implementation and original assets. Do not reuse copyrighted game assets.

3. Room and Multiplayer System

Build a complete room/lobby system.

Main menu

- Play Online
- Create Room
- Join Room
- Settings
- How to Play

Room creation

- Generate a unique 6-character room code.
- Host automatically becomes Player 1.
- Display waiting-for-player status.
- Show connection status.
- Allow copying the room code.

Room joining

- Player 2 enters the room code.
- Validate the room code.
- Connect both players.
- Display both player names.
- Show ready status.
- Start only when both players are connected.

Match room

Create a proper Buckshot-inspired environment with:

- Two opposing player positions.
- A central table.
- Shotgun in the center.
- Ammunition display.
- Item inventory.
- Player turn indicators.
- Health indicators.
- Interaction animations.

Both players must see the same game state.

4. Gameplay Mechanics

Implement a complete turn-based multiplayer experience.

Include:

- Alternating player turns.
- Ammunition loading phase.
- Randomized live and blank ammunition.
- Hidden ammunition sequence.
- Shooting opponent.
- Shooting yourself where the rules permit.
- Turn switching.
- Health tracking.
- Round progression.
- Win and lose conditions.
- Match restart.

Items

Implement the recognizable item-based gameplay system:

- Magnifying glass: Reveal the current shell.
- Cigarettes: Restore health.
- Handcuffs: Restrict the opponent's next turn.
- Beer: Eject the current shell.
- Saw: Modify the next shot's damage.

Implement item effects with proper server-side validation.

Important

The server must be authoritative for:

- Ammunition generation.
- Ammunition order.
- Damage.
- Item usage.
- Turn ownership.
- Match results.

Never trust client-side gameplay calculations.

5. Mobile-First UI/UX

Mobile is the primary platform, not an afterthought.

Design for 360px–430px phone screens.

Requirements:

- Portrait orientation support.
- Responsive layout.
- Large touch-friendly buttons.
- No hover-dependent interactions.
- No tiny text.
- No accidental double taps.
- Safe-area support.
- No horizontal overflow.
- Smooth scrolling where required.
- Clear visual feedback.
- Proper loading states.
- Connection-loss notifications.

Gameplay should feel like a compact mobile game, not a desktop website squeezed onto a phone.

6. Animations and Audio

Add polished animations:

- Room entrance.
- Camera transitions.
- Weapon interaction.
- Ammunition loading.
- Item usage.
- Shooting effects.
- Health changes.
- Turn transitions.
- Victory and defeat screens.

Add atmospheric audio:

- Room ambience.
- Mechanical sounds.
- Table interactions.
- Weapon sound effects.
- UI feedback.
- Suspenseful background audio.

Include mute and volume controls.

Respect mobile browser audio restrictions: start audio after user interaction.

7. Technical Architecture

Choose a lightweight and reliable stack.

Preferred:

- Frontend: HTML, CSS, JavaScript or lightweight framework.
- Backend: Node.js.
- Multiplayer: Socket.IO or WebSockets.
- Room management: Server-side room state.
- Styling: Custom CSS.

Keep the project lightweight and suitable for local hosting.

Suggested structure:

/client
/assets
/audio
/images
/styles
/scripts

/server
index.js
rooms.js
game.js
validation.js

package.json
README.md

You may improve this structure when appropriate.

8. Pixelcore Skill

I have a Pixelcore skill available.

Before implementation:

1. Inspect installed skills.
2. Check whether Pixelcore is suitable for this project.
3. Read its instructions if relevant.
4. Use it for pixel-art assets and visual elements where appropriate.
5. You may install additional relevant skills if genuinely necessary.

Do not waste time installing unnecessary dependencies.

9. Development Workflow

Work independently through the complete project.

PHASE 1 — RESEARCH

- Analyze Buckshot Roulette's gameplay structure.
- Identify its main gameplay loop.
- Plan the room layout.
- Plan the multiplayer architecture.
- Plan mobile interactions.

PHASE 2 — DESIGN

- Create the main menu.
- Create the lobby.
- Create the room environment.
- Create the gameplay HUD.
- Establish a consistent visual design system.

PHASE 3 — IMPLEMENTATION

- Build the backend.
- Implement room creation and joining.
- Implement multiplayer synchronization.
- Implement gameplay mechanics.
- Implement items.
- Implement animations and audio.
- Connect every UI interaction.

PHASE 4 — TESTING
Test everything.

Multiplayer tests:

- Two phones joining the same room.
- Invalid room codes.
- Player disconnecting.
- Player reconnecting.
- Both players receiving identical game states.
- Turn synchronization.
- Simultaneous action attempts.
- Room cleanup.

Gameplay tests:

- Ammunition generation.
- Correct turn switching.
- Item effects.
- Damage calculations.
- Health updates.
- Round progression.
- Win conditions.
- Match restart.

Mobile tests:

- Android Chrome.
- Small screens.
- Different screen sizes.
- Touch interactions.
- Audio controls.
- Portrait layout.
- Network interruptions.

PHASE 5 — FINAL QUALITY CHECK

- Find and fix JavaScript errors.
- Check browser console.
- Check backend logs.
- Fix broken buttons.
- Fix incorrect game states.
- Check responsive layouts.
- Verify both players can complete an entire match.
- Check for memory leaks and synchronization issues.

Do not claim a feature works until you have tested it.

10. Localhost and Mobile Access

The game must run on my local machine.

Requirements:

- Start backend with a simple command.
- Bind the server to 0.0.0.0.
- Make it accessible through the local network.
- Display the local network URL in the terminal.
- Both mobile devices must be able to connect.
- Use the same backend instance for both players.
- Handle refreshes and unexpected disconnects gracefully.

Provide a README with exact setup and launch instructions.

11. Quality Standards

Do not produce:

- A generic gaming dashboard.
- A basic HTML prototype.
- A static room screenshot.
- Fake multiplayer.
- Buttons that do nothing.
- Placeholder gameplay.
- Unfinished mechanics.
- Desktop-only controls.

Prioritize:

1. Actual multiplayer functionality.
2. Accurate core gameplay.
3. Immersive room atmosphere.
4. Excellent mobile UI/UX.
5. Smooth animations.
6. Performance and reliability.

12. Final Deliverables

When finished, provide:

1. Complete playable project.
2. Working two-player room system.
3. Complete game mechanics.
4. Responsive mobile UI.
5. Original visual assets.
6. Sound effects and settings.
7. README and launch instructions.
8. Testing report.
9. List of implemented features.
10. Known limitations, if any.

IMPORTANT: Do not stop after creating the initial interface. Continue implementing, running, testing, identifying issues, and fixing them until the complete two-player game is playable.

Your final goal is a polished, atmospheric, genuinely fun two-player Buckshot Roulette-inspired browser game that works on two separate mobile phones connected to the same local network.
