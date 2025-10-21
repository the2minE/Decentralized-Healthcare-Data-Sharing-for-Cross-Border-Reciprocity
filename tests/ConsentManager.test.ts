import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, principalCV, tupleCV, booleanCV, optionalCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PATIENT = 101;
const ERR_INVALID_PROVIDER = 102;
const ERR_ALREADY_GRANTED = 103;
const ERR_NOT_GRANTED = 104;
const ERR_INVALID_TIMESTAMP = 105;
const ERR_INVALID_DURATION = 106;
const ERR_AUTHORITY_NOT_SET = 107;
const ERR_INVALID_RECORD_ID = 108;
const ERR_ACCESS_EXPIRED = 109;
const ERR_INVALID_MAX_GRANTS = 110;

interface Consent {
  grantedAt: number;
  duration: number;
  active: boolean;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ConsentManagerMock {
  state: {
    authorityContract: string | null;
    maxGrants: number;
    grantCounter: number;
    consents: Map<string, Consent>;
    patientGrants: Map<string, { grantCount: number }>;
    providerAccess: Map<string, { accessCount: number }>;
  } = {
    authorityContract: null,
    maxGrants: 1000,
    grantCounter: 0,
    consents: new Map(),
    patientGrants: new Map(),
    providerAccess: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1PATIENT";

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      authorityContract: null,
      maxGrants: 1000,
      grantCounter: 0,
      consents: new Map(),
      patientGrants: new Map(),
      providerAccess: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1PATIENT";
  }

  getConsent(patient: string, provider: string, recordId: number): Consent | null {
    return this.state.consents.get(`${patient}-${provider}-${recordId}`) || null;
  }

  getPatientGrantCount(patient: string): Result<number> {
    return { ok: true, value: this.state.patientGrants.get(patient)?.grantCount || 0 };
  }

  getProviderAccessCount(provider: string): Result<number> {
    return { ok: true, value: this.state.providerAccess.get(provider)?.accessCount || 0 };
  }

  hasActiveConsent(patient: string, provider: string, recordId: number): Result<boolean> {
    const consent = this.getConsent(patient, provider, recordId);
    if (!consent || !consent.active) return { ok: true, value: false };
    return { ok: true, value: consent.grantedAt + consent.duration > this.blockHeight };
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxGrants(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_MAX_GRANTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    this.state.maxGrants = newMax;
    return { ok: true, value: true };
  }

  grantAccess(provider: string, recordId: number, duration: number): Result<boolean> {
    if (provider === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (recordId <= 0) return { ok: false, value: ERR_INVALID_RECORD_ID };
    if (duration <= 0 || duration > 525600) return { ok: false, value: ERR_INVALID_DURATION };
    if (this.state.grantCounter >= this.state.maxGrants) return { ok: false, value: ERR_INVALID_MAX_GRANTS };
    const key = `${this.caller}-${provider}-${recordId}`;
    if (this.state.consents.has(key)) return { ok: false, value: ERR_ALREADY_GRANTED };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    
    this.state.consents.set(key, { grantedAt: this.blockHeight, duration, active: true });
    const currentGrants = this.state.patientGrants.get(this.caller)?.grantCount || 0;
    this.state.patientGrants.set(this.caller, { grantCount: currentGrants + 1 });
    const currentAccess = this.state.providerAccess.get(provider)?.accessCount || 0;
    this.state.providerAccess.set(provider, { accessCount: currentAccess + 1 });
    this.state.grantCounter++;
    return { ok: true, value: true };
  }

  revokeAccess(provider: string, recordId: number): Result<boolean> {
    if (provider === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (recordId <= 0) return { ok: false, value: ERR_INVALID_RECORD_ID };
    const key = `${this.caller}-${provider}-${recordId}`;
    const consent = this.state.consents.get(key);
    if (!consent || !consent.active) return { ok: false, value: ERR_NOT_GRANTED };
    
    this.state.consents.set(key, { ...consent, active: false });
    const currentGrants = this.state.patientGrants.get(this.caller)?.grantCount || 0;
    this.state.patientGrants.set(this.caller, { grantCount: currentGrants - 1 });
    const currentAccess = this.state.providerAccess.get(provider)?.accessCount || 0;
    this.state.providerAccess.set(provider, { accessCount: currentAccess - 1 });
    return { ok: true, value: true };
  }

  verifyAccess(patient: string, provider: string, recordId: number): Result<boolean> {
    if (provider === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (recordId <= 0) return { ok: false, value: ERR_INVALID_RECORD_ID };
    const key = `${patient}-${provider}-${recordId}`;
    const consent = this.state.consents.get(key);
    if (!consent || !consent.active) return { ok: false, value: ERR_NOT_GRANTED };
    if (consent.grantedAt + consent.duration <= this.blockHeight) return { ok: false, value: ERR_ACCESS_EXPIRED };
    return { ok: true, value: true };
  }

  extendAccessDuration(provider: string, recordId: number, newDuration: number): Result<boolean> {
    if (provider === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (recordId <= 0) return { ok: false, value: ERR_INVALID_RECORD_ID };
    if (newDuration <= 0 || newDuration > 525600) return { ok: false, value: ERR_INVALID_DURATION };
    const key = `${this.caller}-${provider}-${recordId}`;
    const consent = this.state.consents.get(key);
    if (!consent || !consent.active) return { ok: false, value: ERR_NOT_GRANTED };
    
    this.state.consents.set(key, { grantedAt: this.blockHeight, duration: newDuration, active: true });
    return { ok: true, value: true };
  }
}

describe("ConsentManager", () => {
  let contract: ConsentManagerMock;

  beforeEach(() => {
    contract = new ConsentManagerMock();
    contract.reset();
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2AUTH");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2AUTH");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("grants access successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.grantAccess("ST1PROVIDER", 1, 1440);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const consent = contract.getConsent("ST1PATIENT", "ST1PROVIDER", 1);
    expect(consent).toEqual({ grantedAt: 0, duration: 1440, active: true });
    expect(contract.getPatientGrantCount("ST1PATIENT").value).toBe(1);
    expect(contract.getProviderAccessCount("ST1PROVIDER").value).toBe(1);
    expect(contract.state.grantCounter).toBe(1);
  });

  it("rejects grant without authority contract", () => {
    const result = contract.grantAccess("ST1PROVIDER", 1, 1440);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_SET);
  });

  it("rejects grant with invalid provider", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.grantAccess("SP000000000000000000002Q6VF78", 1, 1440);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects grant with invalid duration", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.grantAccess("ST1PROVIDER", 1, 0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DURATION);
  });

  it("rejects grant with invalid record ID", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.grantAccess("ST1PROVIDER", 0, 1440);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RECORD_ID);
  });

  it("rejects duplicate grant", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.grantAccess("ST1PROVIDER", 1, 1440);
    const result = contract.grantAccess("ST1PROVIDER", 1, 1440);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_GRANTED);
  });

  it("revokes access successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.grantAccess("ST1PROVIDER", 1, 1440);
    const result = contract.revokeAccess("ST1PROVIDER", 1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const consent = contract.getConsent("ST1PATIENT", "ST1PROVIDER", 1);
    expect(consent?.active).toBe(false);
    expect(contract.getPatientGrantCount("ST1PATIENT").value).toBe(0);
    expect(contract.getProviderAccessCount("ST1PROVIDER").value).toBe(0);
  });

  it("rejects revoke for non-existent consent", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.revokeAccess("ST1PROVIDER", 1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_GRANTED);
  });

  it("verifies active consent successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.grantAccess("ST1PROVIDER", 1, 1440);
    const result = contract.verifyAccess("ST1PATIENT", "ST1PROVIDER", 1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("rejects verify for expired consent", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.grantAccess("ST1PROVIDER", 1, 1440);
    contract.blockHeight = 1441;
    const result = contract.verifyAccess("ST1PATIENT", "ST1PROVIDER", 1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ACCESS_EXPIRED);
  });

  it("extends access duration successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.grantAccess("ST1PROVIDER", 1, 1440);
    const result = contract.extendAccessDuration("ST1PROVIDER", 1, 2880);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const consent = contract.getConsent("ST1PATIENT", "ST1PROVIDER", 1);
    expect(consent).toEqual({ grantedAt: 0, duration: 2880, active: true });
  });

  it("rejects extend for non-existent consent", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.extendAccessDuration("ST1PROVIDER", 1, 2880);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_GRANTED);
  });

  it("sets max grants successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.setMaxGrants(500);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.maxGrants).toBe(500);
  });

  it("rejects max grants change without authority", () => {
    const result = contract.setMaxGrants(500);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_SET);
  });
});