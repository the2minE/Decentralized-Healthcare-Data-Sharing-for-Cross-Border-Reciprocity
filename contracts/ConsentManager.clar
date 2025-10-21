(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PATIENT u101)
(define-constant ERR-INVALID-PROVIDER u102)
(define-constant ERR-ALREADY-GRANTED u103)
(define-constant ERR-NOT-GRANTED u104)
(define-constant ERR-INVALID-TIMESTAMP u105)
(define-constant ERR-INVALID-DURATION u106)
(define-constant ERR-AUTHORITY-NOT-SET u107)
(define-constant ERR-INVALID-RECORD-ID u108)
(define-constant ERR-ACCESS-EXPIRED u109)
(define-constant ERR-INVALID-MAX-GRANTS u110)

(define-data-var authority-contract (optional principal) none)
(define-data-var max-grants uint u1000)
(define-data-var grant-counter uint u0)

(define-map consents
  { patient: principal, provider: principal, record-id: uint }
  { granted-at: uint, duration: uint, active: bool })

(define-map patient-grants
  { patient: principal }
  { grant-count: uint })

(define-map provider-access
  { provider: principal }
  { access-count: uint })

(define-read-only (get-consent (patient principal) (provider principal) (record-id uint))
  (map-get? consents { patient: patient, provider: provider, record-id: record-id }))

(define-read-only (get-patient-grant-count (patient principal))
  (default-to { grant-count: u0 } (map-get? patient-grants { patient: patient })))

(define-read-only (get-provider-access-count (provider principal))
  (default-to { access-count: u0 } (map-get? provider-access { provider: provider })))

(define-read-only (has-active-consent (patient principal) (provider principal) (record-id uint))
  (match (get-consent patient provider record-id)
    consent
    (if (get active consent)
        (if (<= (+ (get granted-at consent) (get duration consent)) block-height)
            false
            true)
        false)
    false))

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED)))

(define-private (validate-duration (duration uint))
  (if (and (> duration u0) (<= duration u525600))
      (ok true)
      (err ERR-INVALID-DURATION)))

(define-private (validate-record-id (record-id uint))
  (if (> record-id u0)
      (ok true)
      (err ERR-INVALID-RECORD-ID)))

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-SET))
    (var-set authority-contract (some contract-principal))
    (ok true)))

(define-public (set-max-grants (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-MAX-GRANTS))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-SET))
    (var-set max-grants new-max)
    (ok true)))

(define-public (grant-access (provider principal) (record-id uint) (duration uint))
  (let ((patient tx-sender)
        (current-grants (get grant-count (get-patient-grant-count patient))))
    (try! (validate-principal provider))
    (try! (validate-record-id record-id))
    (try! (validate-duration duration))
    (asserts! (< (var-get grant-counter) (var-get max-grants)) (err ERR-INVALID-MAX-GRANTS))
    (asserts! (is-none (get-consent patient provider record-id)) (err ERR-ALREADY-GRANTED))
    (map-set consents
      { patient: patient, provider: provider, record-id: record-id }
      { granted-at: block-height, duration: duration, active: true })
    (map-set patient-grants
      { patient: patient }
      { grant-count: (+ current-grants u1) })
    (map-set provider-access
      { provider: provider }
      { access-count: (+ (get access-count (get-provider-access-count provider)) u1) })
    (var-set grant-counter (+ (var-get grant-counter) u1))
    (print { event: "access-granted", patient: patient, provider: provider, record-id: record-id })
    (ok true)))

(define-public (revoke-access (provider principal) (record-id uint))
  (let ((patient tx-sender)
        (consent (get-consent patient provider record-id)))
    (try! (validate-principal provider))
    (try! (validate-record-id record-id))
    (asserts! (is-some consent) (err ERR-NOT-GRANTED))
    (match consent
      c
      (begin
        (asserts! (get active c) (err ERR-NOT-GRANTED))
        (map-set consents
          { patient: patient, provider: provider, record-id: record-id }
          { granted-at: (get granted-at c), duration: (get duration c), active: false })
        (map-set patient-grants
          { patient: patient }
          { grant-count: (- (get grant-count (get-patient-grant-count patient)) u1) })
        (map-set provider-access
          { provider: provider }
          { access-count: (- (get access-count (get-provider-access-count provider)) u1) })
        (print { event: "access-revoked", patient: patient, provider: provider, record-id: record-id })
        (ok true))
      (err ERR-NOT-GRANTED))))

(define-public (verify-access (patient principal) (provider principal) (record-id uint))
  (let ((consent (get-consent patient provider record-id)))
    (try! (validate-principal provider))
    (try! (validate-record-id record-id))
    (asserts! (is-some consent) (err ERR-NOT-GRANTED))
    (match consent
      c
      (begin
        (asserts! (get active c) (err ERR-NOT-GRANTED))
        (asserts! (<= (+ (get granted-at c) (get duration c)) block-height) (err ERR-ACCESS-EXPIRED))
        (ok true))
      (err ERR-NOT-GRANTED))))

(define-public (extend-access-duration (provider principal) (record-id uint) (new-duration uint))
  (let ((patient tx-sender)
        (consent (get-consent patient provider record-id)))
    (try! (validate-principal provider))
    (try! (validate-record-id record-id))
    (try! (validate-duration new-duration))
    (asserts! (is-some consent) (err ERR-NOT-GRANTED))
    (match consent
      c
      (begin
        (asserts! (get active c) (err ERR-NOT-GRANTED))
        (map-set consents
          { patient: patient, provider: provider, record-id: record-id }
          { granted-at: block-height, duration: new-duration, active: true })
        (print { event: "access-extended", patient: patient, provider: provider, record-id: record-id })
        (ok true))
      (err ERR-NOT-GRANTED))))