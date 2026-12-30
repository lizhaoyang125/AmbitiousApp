import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const file = path => new URL('../' + path, import.meta.url);
const json = path => JSON.parse(readFileSync(file(path), 'utf8'));
const config = json('tools/ShopWebMobile.json');
const scene = 'db://assets/Shop.scene';

test('the mobile build boots the shop and excludes the old Main scene', () => {
    const { uuid } = json('assets/Shop.scene.meta');
    assert.equal(config.platform, 'web-mobile');
    assert.equal(config.packages['web-mobile'].orientation, 'portrait');
    assert.equal(config.debug, false);
    assert.equal(config.startScene, uuid);
    assert.deepEqual(config.scenes, [{ url: scene, uuid }]);
});

const output = 'build/' + config.outputName;
test('the built Web Mobile package launches the bundled shop in portrait', {
    skip: !existsSync(file(output)) && 'Build tools/ShopWebMobile.json in Creator to verify the output',
}, () => {
    assert.ok(existsSync(file(output + '/index.html')));
    const settings = json(output + '/src/settings.json');
    assert.equal(settings.launch.launchScene, scene);
    assert.equal(settings.screen.orientation, 'portrait');
    assert.deepEqual(Object.keys(json(output + '/assets/main/config.json').scenes), [scene]);
});
