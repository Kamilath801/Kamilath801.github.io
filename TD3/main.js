import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const API_KEY = 'rc_live_3c016bda6b3d41239f68bcac382a955a';
const PAYS = [
  { nom: 'France', code: 'FR' },
  { nom: 'Benin', code: 'BJ' },
  { nom: 'Japan', code: 'JP' },
  { nom: 'Brazil', code: 'BR' },
  { nom: 'Canada', code: 'CA' },
  { nom: 'Australia', code: 'AU' },
  { nom: 'India', code: 'IN' },
  { nom: 'South Africa', code: 'ZA' },
  { nom: 'Mexico', code: 'MX' },
  { nom: 'Egypt', code: 'EG' },
];

const info = document.getElementById('info');

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 1.3;
controls.maxDistance = 10;

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const soleil = new THREE.DirectionalLight(0xffffff, 1.5);
soleil.position.set(5, 3, 5);
scene.add(soleil);

const texture = new THREE.TextureLoader().load('./earth.jpg');
texture.colorSpace = THREE.SRGBColorSpace;
const terre = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshStandardMaterial({ map: texture })
);
scene.add(terre);

function latLonToVector3(lat, lon, rayon = 1) {
  const phi = THREE.MathUtils.degToRad(lat);
  const lambda = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(
    rayon * Math.cos(phi) * Math.cos(lambda),
    rayon * Math.sin(phi),
    -rayon * Math.cos(phi) * Math.sin(lambda)
  );
}

function orienterVersExterieur(objet, lat, lon) {
  const normale = latLonToVector3(lat, lon);
  objet.position.copy(normale);
  objet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normale);
}

const cliquables = [];

function ajouterMaPosition(lat, lon) {
  const marqueur = new THREE.Group();
  const tige = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  tige.position.y = 0.04;
  const tete = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0x550000 })
  );
  tete.position.y = 0.08;
  tete.userData.texte = `Vous êtes ici : ${lat.toFixed(4)}°, ${lon.toFixed(4)}°`;
  cliquables.push(tete);
  marqueur.add(tige, tete);
  orienterVersExterieur(marqueur, lat, lon);
  terre.add(marqueur);
}

const flagLoader = new THREE.TextureLoader();
flagLoader.setCrossOrigin('anonymous');

function ajouterDrapeau(pays) {
  const { lat, lng } = pays.coordinates;
  const code = pays.codes.alpha_2.toLowerCase();
  const nom = pays.names.translations?.fra?.common ?? pays.names.common;
  const capitale = pays.capitals?.[0]?.name ?? '—';
  const population = pays.population?.toLocaleString('fr-FR') ?? '—';

  const marqueur = new THREE.Group();
  const mat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.003, 0.003, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xdddddd })
  );
  mat.position.y = 0.06;

  const drapeauTexture = flagLoader.load(`https://flagcdn.com/w160/${code}.png`);
  drapeauTexture.colorSpace = THREE.SRGBColorSpace;
  const drapeau = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, 0.06),
    new THREE.MeshBasicMaterial({ map: drapeauTexture, side: THREE.DoubleSide })
  );
  drapeau.position.set(0.045, 0.09, 0);
  drapeau.userData.texte = `${nom} — capitale : ${capitale} — ${population} habitants`;
  cliquables.push(drapeau);

  marqueur.add(mat, drapeau);
  orienterVersExterieur(marqueur, lat, lng);
  terre.add(marqueur);
}

async function chargerPays({ nom, code }) {
  const url = `https://api.restcountries.com/countries/v5?q=${encodeURIComponent(nom)}&limit=10&api_key=${API_KEY}`;
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`REST Countries : erreur ${reponse.status}`);
  const json = await reponse.json();
  const pays = json.data.objects.find((p) => p.codes.alpha_2 === code);
  if (!pays) throw new Error(`${nom} introuvable`);
  ajouterDrapeau(pays);
}

info.textContent = 'Chargement des pays…';
Promise.allSettled(PAYS.map(chargerPays)).then((resultats) => {
  const erreurs = resultats.filter((r) => r.status === 'rejected');
  erreurs.forEach((e) => console.error(e.reason));
  info.textContent = erreurs.length
    ? `${PAYS.length - erreurs.length}/${PAYS.length} pays chargés (voir la console)`
    : 'Cliquez sur un drapeau ou sur votre position';
});

if ('geolocation' in navigator) {
  navigator.geolocation.getCurrentPosition(
    (pos) => ajouterMaPosition(pos.coords.latitude, pos.coords.longitude),
    (err) => console.warn('Géolocalisation refusée :', err.message)
  );
}

const raycaster = new THREE.Raycaster();
const souris = new THREE.Vector2();
renderer.domElement.addEventListener('click', (e) => {
  souris.x = (e.clientX / window.innerWidth) * 2 - 1;
  souris.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(souris, camera);
  const touche = raycaster.intersectObjects([terre, ...cliquables], false)[0];
  if (touche && touche.object.userData.texte) info.textContent = touche.object.userData.texte;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
