import { LMBSConfig } from "./src/types.js";
import { LmbsBattlerState } from "./src/BattlerState.js";
import { LmbsActionPipeline } from "./src/ActionPipeline.js";
import { LmbsEngineCore } from "./src/EngineCore.js";

// Export all the shared structural schemas and types for external use
export * from "./src/types.js";
export { LmbsBattlerState } from "./src/BattlerState.js";
export { LmbsActionPipeline } from "./src/ActionPipeline.js";
export { LmbsEngineCore } from "./src/EngineCore.js";

/**
 * A convenience facade class that acts as a single point of interaction 
 * for the Linear Motion Battle System. It wraps the core, pipeline, and 
 * configurations into one simple instance.
 */
export class LinearMotionBattleSystem {
  public core: LmbsEngineCore;
  public pipeline: LmbsActionPipeline;
  private database: { skills: any[]; items: any[] };

  constructor(options: {
    screenWidth: number;
    screenHeight: number;
    config: LMBSConfig;
    skillsDatabase: any[];
    itemsDatabase: any[];
  }) {
    // 1. Instantiate the central physical simulation environment cleanly
    this.core = new LmbsEngineCore(
      options.screenWidth,
      options.screenHeight,
      options.config
    );

    // 2. Instantiate the combat action parsing pipeline cleanly
    this.pipeline = new LmbsActionPipeline({
      fallbackKnockbackX: options.config.fallbackKnockbackX,
      fallbackKnockbackY: options.config.fallbackKnockbackY,
      fallbackKnockbackDuration: options.config.fallbackKnockbackDuration,
      fallbackHitstun: options.config.fallbackHitstun,
      lmbsKeyAttack: "ok", 
      lmbsKeySkill: "alt"
    });

    // 3. Cache external database profiles for rapid runtime lookup operations
    this.database = {
      skills: options.skillsDatabase,
      items: options.itemsDatabase
    };
  }

  /**
   * Registers an active entity straight into the running engine simulation pools.
   */
  public spawnParticipant(battler: LmbsBattlerState): void {
    this.core.registerBattler(battler);
    battler.lmbsPrepare();
  }

  /**
   * Removes an entity when they flee or are completely disposed of by a system lifecycle.
   */
  public despawnParticipant(battler: LmbsBattlerState): void {
    battler.lmbsOnBattleEnd();
    this.core.unregisterBattler(battler);
  }

  /**
   * Requests an engine entity execute an active action. Passes target context directly.
   */
  public triggerAction(user: LmbsBattlerState, actionId: number, isItem: boolean = false, target: LmbsBattlerState | null = null): void {
    const typeIndex = isItem ? 1 : 0;
    this.pipeline.lmbsAction(user, actionId, typeIndex, target, this.database);
  }

  /**
   * Advances the simulation step by processing physics, collisions, timers, and cycles.
   * Call this function inside your requestAnimationFrame loop or framework delta tick.
   */
  public tick(): void {
    // 1. Process kinetic displacements, drag, wall collisions, and gravity curves
    this.core.update();

    // 2. Update status cooldown variables, hit freeze states, and AI timers
    this.core.updateEntityStates();

    // 3. Process active spell casting delays and channeling routines
    this.core.updateCastingLoops(this.pipeline, this.database);

    // 4. Run geometric intersection checks between active weapon hitboxes and targets
    this.core.updateCollisionLoops();

    // 5. Progress action lifespan thresholds, multi-hit delays, and chain skill routines
    this.core.updateActionLifecycles(this.pipeline);
  }
}
