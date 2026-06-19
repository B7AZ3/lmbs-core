/**
 * Global Configuration for the LMBS Engine.
 * Replaces RPG Maker plugin parameters.
 */
export interface LMBSConfig {
  turnDuration: number;       // Amount of frames for one turn (e.g., poison ticks)
  gravityPower: number;       // Downward acceleration constant
  groundHeightOffset: number; // Pixels added or subtracted from the calculated baseline floor
  damageReaction: boolean;    // true: stay vulnerable during hitstun; false: invulnerable
  agilityMultiplier: number;  // 0 to ignore character Agility, >0 to scale movement speed
  normalAttackRate: number;   // Base AI action frequency threshold
  deadPoseYOffset: number;    // Y-axis offset adjustment when a battler dies
  shadowYOffset: number;      // Y-axis positioning offset for rendering actor shadows
  
  // Default fallbacks introduced by the Unofficial Knockback Patch
  fallbackKnockbackX: number;
  fallbackKnockbackY: number;
  fallbackKnockbackDuration: number;
  fallbackHitstun: number;
}

/**
 * Interface to extract asset file paths.
 * Replaces direct ImageManager filesystem coupling.
 */
export interface LMBSAssetResolver {
  getBattlerPath(filename: string): string;
  getSkillPath(filename: string): string;
}

/**
 * Interface to bridge external RPG/Engine stats to the LMBS engine.
 * Decouples the engine from RPG Maker database objects.
 */
export interface ExternalBattlerData {
  actorOrEnemyId: number;
  isActor: boolean;
  agi: number;                // Agility used for speed calculations
  attackSkillId: number;      // Default basic attack ID
  skills: number[];           // Array of equipped/usable skill IDs
  enemyActions?: Array<{ skillId: number }>; // For enemies: configured action lists
  note: string;               // Raw metadata string containing the LMBS tags
  groundHeightOffset: number;
}

/**
 * Structure mapping Moghunter's Jump array state.
 * Original representation: [allowed, isActive, power, currentFrames]
 */
export interface JumpState {
  allowed: boolean;
  isActive: boolean;
  power: number;
  currentFrame: number;
}

/**
 * Structure mapping Moghunter's Dash array state.
 * Original representation: [allowed, isActive, unknown/flag]
 */
export interface DashState {
  allowed: boolean;
  isActive: boolean;
  flag: boolean;
}

/**
 * Structure mapping Moghunter's Knockback array state.
 * Original representation: [allowed, velocityX, velocityY, duration, phase]
 */
export interface KnockbackState {
  allowed: boolean;
  velocityX: number;
  velocityY: number;
  duration: number;
  phase: number;
}

/**
 * Structure mapping Moghunter's Guard array state.
 * Original representation: [allowed, isActive, duration, flag1, flag2, guardRate]
 */
export interface GuardState {
  allowed: boolean;
  isActive: boolean;
  duration: number;
  flag1: boolean;
  flag2: boolean;
  guardRate: number; // AI property frequency
}

/**
 * Structure mapping Moghunter's Flying array state.
 * Original representation: [allowed, isActive, height, currentFrames]
 */
export interface FlyingState {
  allowed: boolean;
  isActive: boolean;
  height: number;
  currentFrame: number;
}

/**
 * Holds data definitions extracted from skill/item records.
 * Populated dynamically via Note tag parsing during an execution tick.
 */
export interface ActionPayload {
  item: any;                  // Reference to raw database data structure (Skill/Item)
  target: any;                // Reference to the active target state object
  duration: number;           // Action active lifespan in frames
  positionMode: string;       // e.g., "projectile", "auto target", "auto target area"
  movement: [number, number]; // Vector modifier applied to projectiles [x, y]
  spriteName: string;         // Dedicated graphic assets linked to projectiles
  area: [number, number, number, number]; // Collision box boundary offsets [up, down, left, right]
  multiHitRepeats: number;    // Number of times an execution cycles hit registration
  hitDelay: number;           // Timing frame wait interval between iterations
  animationId: number;        // Visual engine reference tracking IDs
  knockbackType: string;      // Behavior identifiers ("normal", etc.)
  ignoreKnockback: boolean;   // Guard break / hyper armor properties
  piercing: boolean;          // Collision continuation rules through targets
  skillType: string;          // Element requirements ("free", "ground", "aerial")
  poseLoop: boolean;          // Animation frame loop flags
  poseSpeed: number;          // Playback adjustments
  userInvulnerable: boolean;  // Full invincibility phase trackers
  knockbackX: number;         // Resulting calculated kinetic push variables
  knockbackY: number;
  knockbackDuration: number;
  hitstun: number;
}
