import { ActionPayload, ExternalBattlerData } from "./types.js";
import { LmbsBattlerState } from "./BattlerState.js";

export class LmbsActionPipeline {
  private fallbackKnockbackX: number;
  private fallbackKnockbackY: number;
  private fallbackKnockbackDuration: number;
  private fallbackHitstun: number;
  private lmbsKeyAttack: string;
  private lmbsKeySkill: string;

  constructor(config: {
    fallbackKnockbackX: number;
    fallbackKnockbackY: number;
    fallbackKnockbackDuration: number;
    fallbackHitstun: number;
    lmbsKeyAttack: string;
    lmbsKeySkill: string;
  }) {
    this.fallbackKnockbackX = config.fallbackKnockbackX;
    this.fallbackKnockbackY = config.fallbackKnockbackY;
    this.fallbackKnockbackDuration = config.fallbackKnockbackDuration;
    this.fallbackHitstun = config.fallbackHitstun;
    this.lmbsKeyAttack = config.lmbsKeyAttack;
    this.lmbsKeySkill = config.lmbsKeySkill;
  }

  /**
   * Replicates `lmbsNeedTargetSelection` 1-to-1.
   * Parses string metadata to see if manual targeting or auto-target mechanisms apply.
   */
  public lmbsNeedTargetSelection(item: any): boolean {
    if (!item) return false;
    if (item.scope === 0) return false;
    if (item.scope === 11) return false;

    let enable = false;
    if (item.note) {
      const item_notes = item.note.split(/[\r\n]+/);
      item_notes.forEach((note: string) => {
        const note_data = note.split(': ');
        if (note_data[0]?.toLowerCase() === "lmbs mode") {
          const par = note_data[1]?.split(':');
          if (par && par[0]) {
            const mode = par[0].toLowerCase();
            if (mode === "auto target" || mode === "auto target area") {
              enable = true;
            }
          }
        }
      });
    }
    return enable;
  }

  /**
   * Replicates `lmbsIsActionForFriends` & `lmbsIsActionForAll` 1-to-1 scope checking.
   */
  public lmbscheckItemScope(list: number[], item: any): boolean {
    if (!item) return false;
    return list.includes(item.scope);
  }

  public lmbsIsActionForFriends(item: any): boolean {
    return this.lmbscheckItemScope([7, 8, 9, 10, 11], item);
  }

  public lmbsIsActionForAll(item: any): boolean {
    return this.lmbscheckItemScope([2, 8, 10], item);
  }

  /**
   * Replicates `lmbsAction` 1-to-1.
   * Resolves properties, parses string arrays, updates counters, and configures the payload.
   */
  public lmbsAction(
    user: LmbsBattlerState,
    actionID: number,
    type: number,
    target: LmbsBattlerState | null,
    externalDatabase: { skills: any[]; items: any[] }
  ): void {
    let item = type === 0 ? externalDatabase.skills[actionID] : externalDatabase.items[actionID];
    
    // Safety exit mapping to user capability check
    if (!this.lmbsCanAction(user, item)) return;

    // Local execution properties matching Moghunter's variable grid
    let duration = 30;
    let position = "projectile";
    let movement: [number, number] = [0, 0];
    let spriteName = "";
    let area: [number, number, number, number] = [0, 0, 0, 0];
    let multHit = item ? item.repeats || 1 : 1;
    let wait = 5;
    let animationID = 0;
    let pose = "";
    let poseLoop = false;
    let userMovement: [number, number] = [0, 0];
    let skillLink = 0;
    let comboLink = 0;
    let comboButton = this.lmbsKeyAttack;
    let comboWindow = 0;
    let endLag = 0;
    let poseDuration = 30;
    let knockback = "normal";
    let superGuard = false;
    let ignoreKnockback = false;
    let piercing = false;
    let skillType = "free";
    let poseSpeed = 8;
    let ignoreGuard = false;
    let userInvulnerable = false;
    let skillName = true;

    // Unofficial Knockback Expansion counter algorithms
    let knockbackCounterX = 0;
    let knockbackCounterY = 0;
    let knockbackCounterDuration = 0;
    let hitstunCounter = 0;

    let knockbackX = 2;
    let knockbackY = 2;
    let knockbackDuration = 15;
    let hitstun = 30;

    user._lmbs_Dash.isActive = false;
    user._lmbs_Casting = [null, 0];
    user._lmbsAllTargets = [false, 0];

    if (item && item.note) {
      const item_notes = item.note.split(/[\r\n]+/);
      item_notes.forEach((note: string) => {
        if (note === "Disable Name") { skillName = false; }

        const note_data = note.split(': ');
        const key = note_data[0]?.toLowerCase();
        const valStr = note_data[1];

        if (key === "lmbs knockbackx" && valStr) {
          const par = valStr.split(':');
          if (par[0]) knockbackX = Number(par[0]);
          knockbackCounterX += 100;
        } else if (key !== "disable name") {
          knockbackCounterX -= 1;
        }

        if (key === "lmbs knockbacky" && valStr) {
          const par = valStr.split(':');
          if (par[0]) knockbackY = Number(par[0]);
          knockbackCounterY += 100;
        } else if (key !== "disable name") {
          knockbackCounterY -= 1;
        }

        if (key === "lmbs knockback duration" && valStr) {
          const par = valStr.split(':');
          if (par[0]) knockbackDuration = Number(par[0]);
          knockbackCounterDuration += 100;
        } else if (key !== "disable name") {
          knockbackCounterDuration -= 1;
        }

        if (key === "lmbs hitstun" && valStr) {
          const par = valStr.split(':');
          if (par[0]) hitstun = Number(par[0]);
          hitstunCounter += 100;
        } else if (key !== "disable name") {
          hitstunCounter -= 1;
        }

        if (key === "lmbs duration" && valStr) {
          const par = valStr.split(':');
          if (par[0]) duration = Number(par[0]);
        }
        if (key === "lmbs ignore guard" && valStr) {
          const par = valStr.split(':');
          ignoreGuard = par[0]?.toLowerCase() === "true";
        }
        if (key === "lmbs knockback type" && valStr) {
          const par = valStr.split(':');
          if (par[0]) knockback = String(par[0]);
        }
        if (key === "lmbs mode" && valStr) {
          const par = valStr.split(':');
          if (par[0]) position = String(par[0]);
        }
        if (key === "lmbs hit delay" && valStr) {
          const par = valStr.split(':');
          if (par[0]) wait = Number(par[0]);
        }
        if (key === "lmbs projectile name" && valStr) {
          const par = valStr.split(':');
          if (par[0]) spriteName = String(par[0]);
        }
        if (key === "lmbs area" && valStr) {
          const par = valStr.split(':');
          if (par && par[0] && par[1] && par[2] && par[3]) {
            area = [Number(par[0]), Number(par[1]), Number(par[2]), Number(par[3])];
          }
        }
        if (key === "lmbs projectile motion" && valStr) {
          const par = valStr.split(':');
          if (par && par[0] && par[1]) movement = [Number(par[0]), Number(par[1])];
        }
        if (key === "lmbs pose duration" && valStr) {
          const par = valStr.split(':');
          if (par[0]) poseDuration = Number(par[0]);
        }
        if (key === "lmbs user motion" && valStr) {
          const par = valStr.split(':');
          if (par && par[0] && par[1]) userMovement = [Number(par[0]), Number(par[1])];
        }
        if (key === "lmbs pose name" && valStr) {
          const par = valStr.split(':');
          if (par[0]) pose = String(par[0]);
        }
        if (key === "lmbs skill chain" && valStr) {
          const par = valStr.split(':');
          if (par[0]) skillLink = Number(par[0]);
        }
        if (key === "lmbs combo chain" && valStr) {
          const par = valStr.split(':');
          if (par[0]) comboLink = Number(par[0]);
        }
        if (key === "lmbs combo button" && valStr) {
          const par = valStr.split(':');
          comboButton = par[0] === "Attack" ? this.lmbsKeyAttack : this.lmbsKeySkill;
        }
        if (key === "lmbs combo window" && valStr) {
          const par = valStr.split(':');
          if (par[0]) comboWindow = Number(par[0]);
        }
        if (key === "lmbs end lag" && valStr) {
          const par = valStr.split(':');
          if (par[0]) endLag = Number(par[0]);
        }
        if (key === "lmbs animation id" && valStr) {
          const par = valStr.split(':');
          if (par[0]) animationID = Number(par[0]);
        }
        if (key === "lmbs user knockback" && valStr) {
          const par = valStr.split(':');
          superGuard = par[0]?.toLowerCase() !== "true";
        }
        if (key === "lmbs ignore knockback" && valStr) {
          const par = valStr.split(':');
          ignoreKnockback = par[0]?.toLowerCase() === "true";
        }
        if (key === "lmbs piercing" && valStr) {
          const par = valStr.split(':');
          piercing = par[0]?.toLowerCase() === "true";
        }
        if (key === "lmbs skill type" && valStr) {
          const par = valStr.split(':');
          if (par[0]) skillType = String(par[0]);
        }
        if (key === "lmbs pose loop" && valStr) {
          const par = valStr.split(':');
          poseLoop = par[0]?.toLowerCase() === "true";
        }
        if (key === "lmbs pose speed" && valStr) {
          const par = valStr.split(':');
          if (par[0]) poseSpeed = Number(par[0]);
        }
        if (key === "lmbs user invulnerable" && valStr) {
          const par = valStr.split(':');
          userInvulnerable = par[0]?.toLowerCase() === "true";
        }
      });
    }

    // Apply Unofficial Patch negative check fallbacks
    if (knockbackCounterX < 0) knockbackX = this.fallbackKnockbackX;
    if (knockbackCounterY < 0) knockbackY = this.fallbackKnockbackY;
    if (knockbackCounterDuration < 0) knockbackDuration = this.fallbackKnockbackDuration;
    if (hitstunCounter < 0) hitstun = this.fallbackHitstun;

    // Validate if elevation matches skill constraints
    if (!this.lmbsIsSkillTypeUsable(user, skillType, user.externalData.groundHeightOffset)) {
      this.lmbsActionUserClear(user);
      return;
    }

    user._lmbs_NeedRefSprite = true;
    const allTargets = this.lmbsIsActionForAll(item);
    const f = this.lmbsIsActionForFriends(item);

    // Team relative adjustments
    let unitID = 0;
    if (user.externalData.isActor) {
        unitID = f ? 0 : 1;
    } else {
        unitID = f ? 1 : 0;
    }

    user._lmbsAllTargets = [allTargets, unitID];

    // Queue the final resolved parameters packet directly into the state stack array
    user._lmbs_ActionSkill = [
        item, target, duration, position, movement, spriteName, area, multHit, wait, animationID,
        knockback, ignoreKnockback, piercing, skillType, poseLoop, poseSpeed, userInvulnerable,
        knockbackX, knockbackY, knockbackDuration, hitstun, pose, poseDuration, skillLink, comboLink,
        comboButton, comboWindow, endLag, superGuard, ignoreGuard, skillName
    ];
    }

    /** Helper implementations for execution gating matching Moghunter conditions. **/
    public lmbsCanAction(user: LmbsBattlerState, item: any): boolean {
        if (user._lmbs_ActionSkill.length > 0) return false; // Is acting
        if (user.lmbsIsCasting()) return false;
        if (user._lmbs_wait > 0) return false;
        if (user._lmbs_Knockback.duration > 0) return false; // Is knockbacking/hitstunned
        if (!item) return false;
        return true;
    }

    public lmbsIsSkillTypeUsable(user: LmbsBattlerState, skillType: string, groundHeight: number): boolean {
        if (user.lmbsCanFly()) return true;
        if (user._lmbs_ForcedAction) return true;
        if (skillType.toLowerCase() === "ground" && user._lmbs_Y !== groundHeight) return false;
        if (skillType.toLowerCase() === "aerial" && user._lmbs_Y >= (groundHeight - 12)) return false;
        return true;
    }

    public lmbsActionUserClear(user: LmbsBattlerState): void {
        user._lmbs_ActionUser = [];
        user._lmbs_ForceMove = [0, 0];
        user._lmbs_ForcedAction = false;
        user._lmbsAllTargets = [false, 0];
        user._lmbs_NeedRefSprite = true;
    }
}