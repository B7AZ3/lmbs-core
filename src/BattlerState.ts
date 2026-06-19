import { 
  ExternalBattlerData, 
  JumpState, 
  DashState, 
  KnockbackState, 
  GuardState, 
  FlyingState,
  ActionPayload
} from "./types.js";

export class LmbsBattlerState {
  // External Core References
  public externalData: ExternalBattlerData;

  // Real-time Spatial & Physics Properties
  public _lmbs_X: number;
  public _lmbs_Y: number;
  public _lmbs_Direction: number; // 2: Left, 4: Right, etc.
  public _lmbs_wait: number;
  public _lmbs_MoveSpeed: number;
  public _lmbs_Walking: boolean;
  public _lmbs_Movement: boolean;
  public _lmbs_bname: string;
  
  // Vector State Structs (Migrated from raw index arrays)
  public _lmbs_Hit: [boolean, number, boolean]; // [isHit, delayFrames, flag]
  public _lmbs_SpriteSize: [number, number];    // [width, height]
  public _lmbs_Jump: JumpState;
  public _lmbs_DoubleJump: JumpState;
  public _lmbs_Knockback: KnockbackState;
  public _lmbs_Dash: DashState;
  public _lmbs_AirDash: JumpState;
  public _lmbs_Flying: FlyingState;
  public _lmbs_Guard: GuardState;
  public _lmbs_Gravity: [boolean, number];       // [isActive, power]

  // Pipeline Buffers & Combat Action Queues
  public _lmbs_ActionSkill: any[];               // Stores active action configuration arrays
  public _lmbs_ActionUser: any[];                // Buffer handling ongoing combos/chains
  public _lmbs_ForcedAction: boolean;
  public _lmbs_ForceMove: [number, number];       // Velocity vector override [x, y]
  public _lmbs_AerialActionDone: boolean;
  public _lmbs_NeedRefSprite: boolean;
  public _lmbs_SuperGuard: boolean;
  public _lmbs_Casting: [any | null, number];    // [SkillObject, currentCastingFrames]
  public _lmbs_target: LmbsBattlerState | null;
  public _lmbsAllTargets: [boolean, number];     // [isScopeAll, targetFactionUnitID]
  
  // Computer AI Configuration & Tick Parameters
  public _lmbsAIMovement: [number, number, number]; // [type, duration, direction]
  public _lmbsAIAction: [number, number, number];   // [currentTimer, phase, actionIntervalRate]
  public _lmbsAISkillList: number[];
  public _lmbsAISkillGround: number[];
  public _lmbsAISkillAerial: number[];
  public _lmbsAISkillCure: number[];
  public _lmbsSkillSize: [number, number, number, number];
  public _lmbsActionTarget: LmbsBattlerState | null;

  // Localized Overrides & Cached Configurations
  public _lmbsNormalAttackID: number;
  public _lmbsCastAnimationID: number;
  public _lmbsDeadPoseYoffset: number;
  public _lmbs_skills: Array<number | null>; // Equipped battle shortcuts index mapping

  constructor(externalData: ExternalBattlerData, baseGravityPower: number, baseDeadPoseY: number) {
    this.externalData = externalData;

    // 1-to-1 Replication of member initialization from initMembers phase
    this._lmbs_wait = 0;
    // Emulate: 200 + Math.randomInt(800)
    this._lmbs_X = 200 + Math.floor(Math.random() * 800);
    this._lmbs_Y = 200;
    this._lmbs_Direction = 2;
    this._lmbs_Hit = [false, 0, false];
    this._lmbs_SpriteSize = [0, 0];
    this._lmbs_MoveSpeed = 5;
    this._lmbs_Walking = false;
    this._lmbs_Movement = true;
    
    // Complex state setups mapped safely to clean object fields
    this._lmbs_Jump = { allowed: true, isActive: false, power: 20, currentFrame: 0 };
    this._lmbs_DoubleJump = { allowed: true, isActive: false, power: 20, currentFrame: 0 };
    this._lmbs_Knockback = { allowed: true, velocityX: 0, velocityY: 0, duration: 0, phase: 0 };
    this._lmbs_Dash = { allowed: true, isActive: false, flag: false };
    this._lmbs_AirDash = { allowed: true, isActive: false, power: 20, currentFrame: 0 };
    this._lmbs_Flying = { allowed: false, isActive: false, height: 10, currentFrame: 0 };
    this._lmbs_Guard = { allowed: true, isActive: false, duration: 0, flag1: false, flag2: false, guardRate: 10 };
    this._lmbs_Gravity = { 0: true, 1: baseGravityPower, length: 2 } as unknown as [boolean, number]; // Preserves structural index checks if array-fallback is executed down-funnel

    this._lmbs_bname = "";
    this._lmbs_ActionSkill = [];
    this._lmbs_ActionUser = [];
    this._lmbs_ForcedAction = false;
    this._lmbs_ForceMove =[0, 0];
    this._lmbs_AerialActionDone = false;
    this._lmbs_NeedRefSprite = false;
    this._lmbs_SuperGuard = false;
    this._lmbs_Casting = [null, 0];
    this._lmbs_target = null;
    this._lmbsAllTargets = [false, 0];

    this._lmbsAIMovement =[0, 0, 0];
    this._lmbsAIAction =[0, 0, 0];
    this._lmbsAISkillList = [];
    this._lmbsAISkillGround = [];
    this._lmbsAISkillAerial = [];
    this._lmbsAISkillCure = [];
    this._lmbsSkillSize =[0, 0, 0, 0];
    this._lmbsActionTarget = null;

    this._lmbsNormalAttackID = externalData.attackSkillId;
    this._lmbsCastAnimationID = 126; // Moghunter default
    this._lmbsDeadPoseYoffset = baseDeadPoseY;
    this._lmbs_skills = [null, null, null, null, null, null, null];
  }

  /**
   * Replicates `lmbsPrepare()` method 1-to-1.
   * Resets active action states and velocities when preparing combat initialization loops.
   */
  public lmbsPrepare(): void {
    this._lmbs_ActionUser = [];
    this._lmbs_ActionSkill = [];
    this._lmbs_Casting = [null, 0];
    this._lmbs_target = null;
    this._lmbsAllTargets = [false, 0];
    this._lmbsAIMovement = [0, 0, 0];
    
    // Emulate: Math.floor(Math.randomInt(this._lmbsAIAction[2] / 2) + (this._lmbsAIAction[2] / 2) + 20)
    const actionInterval = this._lmbsAIAction[2];
    this._lmbsAIAction[0] = Math.floor((Math.random() * (actionInterval / 2)) + (actionInterval / 2) + 20);
    
    this._lmbsAISkillList = [];
    this._lmbsAISkillGround = [];
    this._lmbsAISkillAerial = [];
    this._lmbsAISkillCure = [];	
    this._lmbsActionTarget = null;
    
    this._lmbs_Jump.isActive = false;
    this._lmbs_Jump.currentFrame = 0;
    this._lmbs_DoubleJump.isActive = false;
    this._lmbs_DoubleJump.currentFrame = 0;			
    this._lmbs_Dash.isActive = false;
    this._lmbs_Dash.flag = false;
    this._lmbs_AirDash.isActive = false;
    this._lmbs_AirDash.currentFrame = 0;	
    
    this._lmbs_Hit = [false, 0, false];
    this._lmbs_AerialActionDone = false;
    
    this._lmbs_Knockback.velocityX = 0;
    this._lmbs_Knockback.velocityY = 0;
    this._lmbs_Knockback.duration = 0;
    this._lmbs_Knockback.phase = 0;
    
    this._lmbs_ForcedAction = false;
    this._lmbs_ForceMove = [0, 0];
    
    this._lmbs_Guard.isActive = false;
    this._lmbs_Guard.duration = 0;
    this._lmbs_Guard.flag1 = false;
    this._lmbs_Guard.flag2 = false;	
    
    this._lmbs_Walking = false;
  }

  /**
   * Replicates `lmbsOnBattleEnd()` method 1-to-1.
   * Flushes operational tracking stacks when exiting the active loop boundary.
   */
  public lmbsOnBattleEnd(): void {
    this._lmbs_ActionUser = [];
    this._lmbs_ForceMove = [0, 0];
    this._lmbs_ForcedAction = false;
    this._lmbs_Casting = [null, 0];
    this._lmbsAllTargets = [false, 0];	
    
    this._lmbs_Knockback.velocityX = 0;
    this._lmbs_Knockback.velocityY = 0;
    this._lmbs_Knockback.duration = 0;
    this._lmbs_Knockback.phase = 0;
    
    this._lmbs_Guard.isActive = false;
    this._lmbs_Guard.duration = 0;
    this._lmbs_Guard.flag1 = false;
    this._lmbs_Guard.flag2 = false;	
    
    this._lmbs_Jump.isActive = false;
    if (this._lmbs_Jump.currentFrame > 5) { this._lmbs_Jump.currentFrame = 5; }
    
    this._lmbs_DoubleJump.isActive = false;
    if (this._lmbs_DoubleJump.currentFrame) { this._lmbs_DoubleJump.currentFrame = 5; }			
    
    this._lmbs_Dash.isActive = false;
    this._lmbs_Dash.flag = false;
    
    this._lmbs_AirDash.isActive = false;
    if (this._lmbs_AirDash.currentFrame > 5) { this._lmbs_AirDash.currentFrame = 5; }	
    
    this._lmbs_ActionUser = [];
    this._lmbs_ActionSkill = [];
    this._lmbs_Walking = false;
    this._lmbs_target = null;
  }

  // --- Core State Accessor Replications ---

  public lmbsTarget(): LmbsBattlerState | false {
    if (!this._lmbs_target) { return false; }
    if (this.isDead()) { return false; }
    return this._lmbs_target;
  }

  public lmbsRequestSkill(): any {
    if (this.lmbsIsCasting()) { return false; }
    return this._lmbs_ActionSkill[0];
  }

  public lmbsIsCasting(): boolean {
    return this._lmbs_Casting[0] !== null && this._lmbs_Casting[1] > 0;
  }

  public isDead(): boolean {
    // This hook defers execution states back to external game system profiles
    return false; // Will be bound to external combat tracking evaluations
  }

  public lmbsAllowMovement(): boolean {
    return this._lmbs_Movement;
  }

  public lmbsCanFly(): boolean {
    return this._lmbs_Flying.allowed;
  }
}
