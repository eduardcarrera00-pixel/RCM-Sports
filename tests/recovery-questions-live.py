"""Staging only. Delete the printed test IDs in staging after the run."""
import json
import os
import secrets
import urllib.error
import urllib.request

KEY = os.environ['AE_STAGING_ANON_KEY']
BASE = 'https://vsejmawuvgwlijluuflp.supabase.co'
created = []


def call(name, action, status=200, token=KEY, **fields):
    req = urllib.request.Request(
        BASE + '/functions/v1/username-auth',
        data=json.dumps(dict(username=name, action=action, **fields)).encode(),
        headers={'apikey': KEY, 'Authorization': 'Bearer ' + token,
                 'Content-Type': 'application/json', 'Origin': 'https://camsports.github.io'})
    try:
        res = urllib.request.urlopen(req, timeout=30)
    except urllib.error.HTTPError as e:
        res = e
    with res:
        body = json.loads(res.read())
        assert res.status == status, (action, res.status, body.get('error', 'unexpected response'))
        assert res.headers['Access-Control-Allow-Origin'] == 'https://camsports.github.io'
        assert 'digest' not in body and 'answers' not in body and 'salt' not in body
        return body


def register(password):
    name = 'camqa_' + secrets.token_hex(7)
    response = call(name, 'register', password=password)
    created.append(response['session']['user']['id'])
    return name, response['session']['access_token'], response['recovery_code']


try:
    password = secrets.token_urlsafe(24)
    new_password = secrets.token_urlsafe(24)
    name, session, code = register(password)
    other, other_session, other_code = register(password)
    ids = ['city', 'team']
    values = ['Bogotá', 'Real Madrid']
    setup = dict(questions=ids, answers=values)
    reset = dict(password=new_password, recovery_code=code)
    assert call(other, 'challenge', recovery_code=other_code) == {'questions': []}
    call(name, 'enroll', 403, token=other_session, **setup)
    call(name, 'enroll', 400, token=session, questions=['city', 'city'], answers=values)
    assert call(name, 'enroll', token=session, **setup) == {'questions_saved': True}
    call(name, 'enroll', 403, token=session, **setup)
    call(name, 'challenge', 400, recovery_code=other_code)
    assert call(name, 'challenge', recovery_code=code) == {'questions': ids}
    print('PASS: enrollment, session ownership, distinct questions, code-gated lookup')
    errors = [call(name, 'recover', 400, **reset, **fields) for fields in [
        {}, {'answers': values[:1]}, {'answers': [values[0], 'Otro']}, {'answers': ['Otra', values[1]]}]]
    assert all(e == errors[0] for e in errors)
    result = call(name, 'recover', **reset, answers=['  BOGOTA  ', 'Real   MADRID'])
    assert result['recovered'] and result['recovery_code'] != code
    call(name, 'recover', 400, **reset, answers=values)
    call(name, 'login', 400, password=password)
    assert call(name, 'login', password=new_password)['session']
    print('PASS: both answers required, normalization, single-use code, new password')
    other_code = call(other, 'recover', recovery_code=other_code, password=new_password)['recovery_code']
    call(other, 'questions', 400, password=password, **setup)
    call(other, 'questions', password=new_password, **setup)
    call(other, 'questions', password=new_password, questions=['pet','school'], answers=['Luna','Colegio Azul'])
    assert call(other, 'challenge', recovery_code=other_code) == {'questions': ['pet','school']}
    call(other, 'recover', 400, password=password, recovery_code=other_code, answers=values)
    for _ in range(4):
        call(other, 'recover', 400, password=password, recovery_code=other_code)
    call(other, 'recover', 429, password=password, recovery_code=other_code)
    print('PASS: legacy recovery, password-confirmed edits, replacement and throttling')
finally:
    print('CLEANUP_USER_IDS=' + json.dumps(created))
