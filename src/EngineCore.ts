import { LMBSConfig } from "./types.js";
import { LmbsBattlerState } from "./BattlerState.js";

export class LmbsEngineCore {
  // Global Match and Screen Settings
  public _lmbsScreenSize: [number, number, number, number]; // [0, width, 0, height]
  public _lmbsGroundHeight: number;
  public _lmbsBattlerOrder: [boolean, boolean]; // [isOrdered, fallbackFlag]
  
  // Active Entity Pools
  private actors: LmbsBattlerState[] = [];
  private enemies: LmbsBattlerState[] = [];
  
  // Engine Tuning Config Cache
  private config: LMBSConfig;

  constructor(width: number, height: number, config: LMBSConfig) {
    this.config = config;
    
    // Replicates Moghunter's global screen geometry layout
    this._lmbsScreenSize = [0, width, 0, height];
    this._lmbsBattlerOrder = [false, false];

    // Replicates Moghunter's internal floor calculation formula:
    // var h = Math.floor(Graphics.height - (Graphics.height / 4));
    // this._lmbsGroundHeight = h + Moghunter.lmbsGroundHeight;
    const baseFloorLine = Math.floor(height - (height / 4));
    this._lmbsGroundHeight = baseFloorLine + config.groundHeightOffset;
  }

  /**
   * Registers a battler to the active physics engine processing pools.
   */
  public registerBattler(battler: LmbsBattlerState): void {
    if (battler.externalData.isActor) {
      if (!this.actors.includes(battler)) {
        this.actors.push(battler);
      }
    } else {
      if (!this.enemies.includes(battler)) {
        this.enemies.push(battler);
      }
    }
    // Set the base ground position relative to our engine baseline
    battler._lmbs_Y = this.getGroundHeightFor(battler);
  }

  /**
   * Removes a battler from the engine processing pool.
   */
  public unregisterBattler(battler: LmbsBattlerState): void {
    if (battler.externalData.isActor) {
      this.actors = this.actors.filter(a => a !== battler);
    } else {
      this.enemies = this.enemies.filter(e => e !== battler);
    }
  }

  /**
   * Computes individual ground height limits, factoring in localized individual offsets.
   */
  public getGroundHeightFor(battler: LmbsBattlerState): number {
    return this._lmbsGroundHeight + battler.externalData.groundHeightOffset;
  }

  /**
   * Exposes raw entity accessors for the ActionPipeline or external rendering systems.
   */
  public getActors(): LmbsBattlerState[] {
    return this.actors;
  }

  public getEnemies(): LmbsBattlerState[] {
    return this.enemies;
  }

  public getAllBattlers(): LmbsBattlerState[] {
    return [...this.actors, ...this.enemies];
  }

  /**
   * Main update tick dispatcher. Typically executed inside a requestAnimationFrame 
   * loop or external game processing tick.
   */
  public update(): void {
    const battlers = this.getAllBattlers();
    for (let i = 0; i < battlers.length; i++) {
      const battler = battlers[i];
      if (!battler) continue;

      this.updatePhysics(battler);
    }
  }

  /**
   * Processes gravity formulas, knockback velocity decay, and horizontal constraints.
   */
  private updatePhysics(battler: LmbsBattlerState): void {
    const groundLimit = this.getGroundHeightFor(battler);

    // 1. Process Active Stagger & Kinetic Knockback Displacement
    if (battler._lmbs_Knockback.duration > 0) {
      // Displace position vectors via real-time velocity curves
      battler._lmbs_X += battler._lmbs_Knockback.velocityX;
      battler._lmbs_Y += battler._lmbs_Knockback.velocityY;

      // Decrement the frame duration ticking down to recovery
      battler._lmbs_Knockback.duration--;

      // Gradually decrease velocities over time to emulate friction/drag
      battler._lmbs_Knockback.velocityX *= 0.9;
      battler._lmbs_Knockback.velocityY *= 0.9;

      if (battler._lmbs_Knockback.duration === 0) {
        battler._lmbs_Knockback.velocityX = 0;
        battler._lmbs_Knockback.velocityY = 0;
      }
    }

    // 2. Process Core Gravity Acceleration
    // _lmbs_Gravity[0] tracks if gravity applies to this individual entity state
    if (battler._lmbs_Gravity[0] && !battler.lmbsCanFly()) {
      if (battler._lmbs_Y < groundLimit) {
        // Apply downward acceleration using Moghunter's constant gravity power property
        const gravityPower = battler._lmbs_Gravity[1];
        battler._lmbs_Y += gravityPower;
      }
    }

    // 3. Process Force Move Modifiers (Forced slide/lunge properties during skills)
    if (battler._lmbs_ForceMove[0] !== 0 || battler._lmbs_ForceMove[1] !== 0) {
      battler._lmbs_X += battler._lmbs_ForceMove[0];
      battler._lmbs_Y += battler._lmbs_ForceMove[1];
    }

    // 4. Floor Boundary Collision and Ground State Normalization
    if (battler._lmbs_Y >= groundLimit) {
      battler._lmbs_Y = groundLimit; // Clamp the position coordinate tightly to the floor line

      // If the entity was mid-jump or mid-air action, clear their spatial flags on touchdown
      if (battler._lmbs_Jump.isActive || battler._lmbs_DoubleJump.isActive || battler._lmbs_AirDash.isActive) {
        battler._lmbs_Jump.isActive = false;
        battler._lmbs_Jump.currentFrame = 0;
        battler._lmbs_DoubleJump.isActive = false;
        battler._lmbs_DoubleJump.currentFrame = 0;
        battler._lmbs_AirDash.isActive = false;
        battler._lmbs_AirDash.currentFrame = 0;
        battler._lmbs_AerialActionDone = false; // Reset the vertical ability gate
      }
    }

    // 5. Screen Wall Boundary Constraints
    // Emulates clipping boundaries to prevent characters from completely walking off the visible landscape
    const minX = this._lmbsScreenSize[0];
    const maxX = this._lmbsScreenSize[1];
    if (battler._lmbs_X < minX) battler._lmbs_X = minX;
    if (battler._lmbs_X > maxX) battler._lmbs_X = maxX;
  }

    /**
   * Main simulation tick extensions. Replicates frame updates for entity locomotion buffers,
   * guard states, character directions, and AI decision countdowns.
   */
  public updateEntityStates(): void {
    const battlers = this.getAllBattlers();
    for (let i = 0; i < battlers.length; i++) {
      const battler = battlers[i];
      if (!battler) continue;

      // 1. Process Global Entity Frame Stalls (Cool-down windows)
      if (battler._lmbs_wait > 0) {
        battler._lmbs_wait--;
      }

      // 2. Process Hit-stun Delay Buffers
      if (battler._lmbs_Hit[1] > 0) {
        battler._lmbs_Hit[1]--;
        if (battler._lmbs_Hit[1] === 0) {
          battler._lmbs_Hit[0] = false; // Recover from hit state block
        }
      }

      // 3. Process Guard Stance Lifespan Decays
      if (battler._lmbs_Guard.isActive && battler._lmbs_Guard.duration > 0) {
        battler._lmbs_Guard.duration--;
        if (battler._lmbs_Guard.duration === 0) {
          battler._lmbs_Guard.isActive = false;
        }
      }

      // 4. Update Horizontal Movement and Direction Facing Calculations
      if (battler.lmbsAllowMovement() && !battler._lmbs_Guard.isActive && battler._lmbs_Knockback.duration === 0) {
        if (battler._lmbs_Walking) {
          // 4: Facing Right, 2: Facing Left (Moghunter direction constants configuration)
          const moveDirection = battler._lmbs_Direction === 4 ? 1 : -1;
          const currentSpeed = battler._lmbs_MoveSpeed;

          // Shift coordinate vectors by active directional displacement
          battler._lmbs_X += moveDirection * currentSpeed;
        }
      }

      // 5. Compute AI Behavior Decision Cycles (Only evaluated if the entity is an Enemy/NPC)
      if (!battler.externalData.isActor && !battler.isDead()) {
        this.updateEnemyAIState(battler);
      }
    }
  }

  /**
   * Simulates computer-controlled entity behaviors and internal decision timers.
   */
  private updateEnemyAIState(battler: LmbsBattlerState): void {
    // Process AI Action Countdown intervals
    if (battler._lmbsAIAction[0] > 0) {
      battler._lmbsAIAction[0]--;
    }

    // Process AI Movement direction/roaming intervals
    if (battler._lmbsAIMovement[1] > 0) {
      battler._lmbsAIMovement[1]--;
      
      if (battler._lmbsAIMovement[0] === 1) {
        // Enforce horizontal walk state across tracking frames
        battler._lmbs_Walking = true;
      } else {
        battler._lmbs_Walking = false;
      }
      
      if (battler._lmbsAIMovement[1] === 0) {
        battler._lmbs_Walking = false;
        battler._lmbsAIMovement[0] = 0; // Reset roaming phase state
      }
    }
  }

    /**
   * Processes channeling, chanting, and casting delays for characters.
   * Decrements active frame clocks and fires actions immediately upon completion.
   */
  public updateCastingLoops(pipeline: any, externalDatabase: { skills: any[]; items: any[] }): void {
    const battlers = this.getAllBattlers();
    for (let i = 0; i < battlers.length; i++) {
      const battler = battlers[i];
      if (!battler) continue;

      // 1. Process Channeling/Casting Frame Countdown
      if (battler._lmbs_Casting[0] !== null && battler._lmbs_Casting[1] > 0) {
        // Decrement structural frame counter remaining
        battler._lmbs_Casting[1]--;

        // 2. Evaluate Cast-Completion Trigger Threshold
        if (battler._lmbs_Casting[1] === 0) {
          const finishedItem = battler._lmbs_Casting[0];
          battler._lmbs_Casting = [null, 0]; // Immediately flush casting status matrix

          // Retrieve target parameters
          const resolvedTarget = battler._lmbs_target;

          // Determine structural category properties (0: Skill, 1: Item standard configuration)
          // Replicates database taxonomy checks
          const itemType = finishedItem.scope !== undefined ? 0 : 1; 

          // 3. Dispatch directly back into ActionPipeline processing loop
          battler._lmbs_ForcedAction = true; // Flag override to bypass standard capability locks
          pipeline.lmbsAction(
            battler,
            finishedItem.id,
            itemType,
            resolvedTarget,
            externalDatabase
          );
          battler._lmbs_ForcedAction = false; // Release lock override
        }
      }
    }
  }

  /**
   * Helper utility method to cancel a battler's channeling phase mid-tick.
   * Crucial for disrupting spells when a character takes damage or is thrown into hitstun.
   */
  public breakCastingPhase(battler: LmbsBattlerState): void {
    if (battler._lmbs_Casting[0] !== null) {
      battler._lmbs_Casting = [null, 0];
      battler._lmbs_NeedRefSprite = true;
    }
  }

    /**
   * Sweeps the active combat fields and calculates positional geometric collisions 
   * between acting entities and potential targets based on active skills.
   */
  public updateCollisionLoops(): void {
    const battlers = this.getAllBattlers();
    for (let i = 0; i < battlers.length; i++) {
      const attacker = battlers[i];
      if (!attacker || attacker.isDead() || attacker._lmbs_ActionSkill.length === 0) continue;

      // Extract the active skill payload array structured by the ActionPipeline
      const skillPayload = attacker._lmbs_ActionSkill;
      const targetFaction = attacker._lmbsAllTargets[1]; // 0: Target Actors, 1: Target Enemies

      // Identify candidate targets based on faction alignment indexes
      const targets = targetFaction === 0 ? this.actors : this.enemies;
      
      this.auditHitboxOverlaps(attacker, skillPayload, targets);
    }
  }

  /**
   * Builds bounding boxes around acting entities and calculates geometric overlaps 
   * against candidate targets.
   */
  private auditHitboxOverlaps(attacker: LmbsBattlerState, payload: any[], targets: LmbsBattlerState[]): void {
    // Replicates payload mapping from Moghunter variables: payload[6] is the area array [up, down, left, right]
    const areaOffsets: [number, number, number, number] = payload[6] || [0, 0, 0, 0];
    
    // Calculate the attack hitbox rectangle absolute screen coordinates
    // Direction changes invert the left/right offset application vectors
    const attackLeft = attacker._lmbs_Direction === 4 
      ? attacker._lmbs_X 
      : attacker._lmbs_X - areaOffsets[3];
    const attackRight = attacker._lmbs_Direction === 4 
      ? attacker._lmbs_X + areaOffsets[2] 
      : attacker._lmbs_X;
    const attackTop = attacker._lmbs_Y - areaOffsets[0];
    const attackBottom = attacker._lmbs_Y + areaOffsets[1];

    for (let j = 0; j < targets.length; j++) {
      const target = targets[j];
      if (!target || target.isDead() || target === attacker) continue;

      // Map out target bounding box using their internal sprite size properties
      const targetWidth = target._lmbs_SpriteSize[0] || 48;
      const targetHeight = target._lmbs_SpriteSize[1] || 48;

      const targetLeft = target._lmbs_X - (targetWidth / 2);
      const targetRight = target._lmbs_X + (targetWidth / 2);
      const targetTop = target._lmbs_Y - targetHeight;
      const targetBottom = target._lmbs_Y;

      // 2D Axis-Aligned Bounding Box (AABB) Intersection Formula
      const isOverlapping = attackLeft < targetRight &&
                            attackRight > targetLeft &&
                            attackTop < targetBottom &&
                            attackBottom > targetTop;

      if (isOverlapping) {
        this.executeImpactResolution(attacker, target, payload);
      }
    }
  }

  /**
   * Resolves an intersection contact point, passing variables down-pipeline to damage processors.
   */
  private executeImpactResolution(attacker: LmbsBattlerState, target: LmbsBattlerState, payload: any[]): void {
    // Intercept and break target casting/channeling states if hitstun applies
    if (!payload[11]) { // payload[11]: ignoreKnockback flag
      this.breakCastingPhase(target);
    }

    // Apply Hit-Registration Stagger Vectors directly to target memory arrays
    // Replicates patch properties: payload[17]=kbX, payload[18]=kbY, payload[19]=kbDuration, payload[20]=hitstun
    const pushDirection = attacker._lmbs_Direction === 4 ? 1 : -1;
    
    target._lmbs_Knockback.velocityX = payload[17] * pushDirection;
    target._lmbs_Knockback.velocityY = -payload[18]; // Negative moves positions upward along Y axes
    target._lmbs_Knockback.duration = payload[19];
    
    target._lmbs_Hit = [true, payload[20], false]; // Lock target in hit-registration freeze
    
    // Explicit structural flag telling external rendering layers to display custom damage impacts
    target._lmbs_NeedRefSprite = true; 
  }

  /**
   * Updates active actions, decrements remaining frame durations, tracks multi-hit delay 
   * counters, and runs cleanup loops when skills reach their expiration thresholds.
   * Replicates Moghunter's action lifecycle processing 1-to-1.
   */
  public updateActionLifecycles(pipeline: any): void {
    const battlers = this.getAllBattlers();
    for (let i = 0; i < battlers.length; i++) {
      const battler = battlers[i];
      if (!battler || battler._lmbs_ActionSkill.length === 0) continue;

      const payload = battler._lmbs_ActionSkill;
      
      // Extract structural timing and multi-hit variables from the payload packet
      // payload[2] = duration, payload[7] = repeats remaining, payload[8] = hit registration delay counter
      let durationRemaining = payload[2];
      let hitsRemaining = payload[7];
      let currentHitDelay = payload[8];

      // 1. Process Global Lifespan Frames Decay
      if (durationRemaining > 0) {
        durationRemaining--;
        payload[2] = durationRemaining; // Write modified frames back to state array
      }

      // 2. Process Multi-Hit Registration Interval Delay Ticks
      // If a skill hits multiple times, it waits a few frames between each hit check
      if (currentHitDelay > 0) {
        currentHitDelay--;
        payload[8] = currentHitDelay;
      }

      // 3. Reset Hit Interval Verification and Refresh Colliders
      if (currentHitDelay === 0 && hitsRemaining > 1) {
        hitsRemaining--;
        payload[7] = hitsRemaining;
        
        // Restore the original hit delay interval from the skill configuration
        // Replicates: payload[8] = original_wait_time (restored to trigger another hit sweep)
        payload[8] = 5; 
      }

      // 4. Action Lifecycle Termination and Cleanup Trigger
      // Fires immediately when the frame duration ticks down to zero
      if (durationRemaining === 0) {
        // Retrieve combo tracking windows before flushing state
        const skillLinkID = payload[23];
        const comboLinkID = payload[24];
        
        // Wipe the action slot to free the character's capabilities state machine
        pipeline.lmbsActionUserClear(battler);

        // 5. Automated Chain Skill Branch Pipeline Trigger
        // If a follow-up skill ID is linked, instantly re-inject it into the execution pipeline
        if (skillLinkID && skillLinkID !== 0 && !battler._lmbs_Knockback.duration) {
          battler._lmbs_ForcedAction = true;
          // Defer back to pipeline processor to immediately chain into the next automated action
          pipeline.lmbsAction(battler, skillLinkID, 0, battler._lmbs_target, { 
            skills: [], 
            items: [] 
          });
          battler._lmbs_ForcedAction = false;
        }
      }
    }
  }
}

