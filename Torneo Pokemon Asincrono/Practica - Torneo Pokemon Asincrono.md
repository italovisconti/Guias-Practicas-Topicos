# Práctica: Torneo Pokémon Asíncrono

## Introducción

En esta práctica crearás un sistema que simula un **torneo Pokémon** consumiendo datos de la [PokeAPI](https://pokeapi.co/). El sistema deberá:

1. **Obtener datos de Pokémon** de forma asíncrona mediante peticiones **HTTP** *Hypertext Transfer Protocol*.
2. **Comparar estadísticas** mediante programación genérica.
3. **Simular batallas y rondas eliminatorias** combinando ambos conceptos.
4. **Cachear resultados** (incluidas peticiones en curso) para optimizar el rendimiento.

### 🌐 API a Utilizar

**PokeAPI v2**: `https://pokeapi.co/` (sin clave de acceso y con formato **JSON** *JavaScript Object Notation*).

Endpoints principales de esta **API** *Application Programming Interface*:
- `https://pokeapi.co/api/v2/pokemon/{id o nombre}` — Obtener un Pokémon específico.
- `https://pokeapi.co/api/v2/pokemon?limit=151` — Listar los Pokémon de la primera generación (se utiliza en la sección Bonus).

---

## 🎯 Parte 1: Configuración Inicial y Tipos Base

### Paso 1.1: Crear y ejecutar el archivo TypeScript

Crea un archivo llamado `pokemon-tournament.ts` (o utiliza el [TS Playground](https://www.typescriptlang.org/play/)).

Para ejecutarlo localmente desde la terminal:
- **Node.js 22.6+ / 24+:** `node pokemon-tournament.ts` (soporta TypeScript nativamente).
- **Con `tsx` (desde Node.js 18+):** `npx tsx pokemon-tournament.ts`.

> [!NOTE]
> La función global `fetch()` está disponible de forma nativa a partir de **Node.js 18** y en todos los navegadores modernos. Para mantener compatibilidad directa con la ejecución nativa en Node.js (`strip-only`), evita usar propiedades abreviadas en parámetros del constructor (`constructor(private campo: Tipo)`) y declara los atributos explícitamente en cada clase.

Agrega los tipos iniciales en `pokemon-tournament.ts`:

```typescript
// Subconjunto de campos utilizados de la respuesta de PokeAPI
// (la API devuelve campos adicionales como height, weight y sprites)
interface PokemonAPIResponse {
  id: number;
  name: string;
  stats: Array<{
    base_stat: number;
    stat: {
      name: string;
    };
  }>;
  types: Array<{
    type: {
      name: string;
    };
  }>;
}

// Nuestro modelo simplificado
interface Pokemon {
  id: number;
  name: string;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  types: string[];
}

type PokemonStat = keyof Pick<Pokemon, 'hp' | 'attack' | 'defense' | 'speed'>;
```

### Paso 1.2: Función de transformación

**EJERCICIO 1:** Implementa una función que transforme la respuesta de la API a nuestro modelo `Pokemon`:

```typescript
function transformPokemon(data: PokemonAPIResponse): Pokemon {
  // TODO: Implementar transformación
  // Pista: usa .find() para buscar cada estadística por nombre:
  // "hp", "attack", "defense", "speed"
}
```

Para conocer la estructura exacta de la respuesta, consulta la [documentación oficial de PokeAPI](https://pokeapi.co/docs/v2#pokemon) o realiza una petición de prueba en el navegador a la **URL** *Uniform Resource Locator* `https://pokeapi.co/api/v2/pokemon/1`.

Recuerda que el método `Array.prototype.find()` es una función de orden superior que recibe un *callback* con la condición de búsqueda y retorna el primer elemento coincidente (o `undefined` si no existe).

**Caso de prueba esperado:** si `data` corresponde a Bulbasaur (`id: 1`), `transformPokemon(data)` debe retornar `{ id: 1, name: 'bulbasaur', hp: 45, attack: 49, defense: 49, speed: 45, types: ['grass', 'poison'] }`.

<details>
<summary>💡 Ver solución</summary>

```typescript
function transformPokemon(data: PokemonAPIResponse): Pokemon {
  const getStat = (statName: string): number => {
    const stat = data.stats.find((s) => s.stat.name === statName);
    return stat ? stat.base_stat : 0;
  };

  return {
    id: data.id,
    name: data.name,
    hp: getStat('hp'),
    attack: getStat('attack'),
    defense: getStat('defense'),
    speed: getStat('speed'),
    types: data.types.map((t) => t.type.name),
  };
}
```
</details>

---

## ⚡ Parte 2: Programación Asíncrona — Fetching de Pokémon

### Paso 2.1: Fetch básico con normalización y manejo de errores

**EJERCICIO 2:** Implementa una función asíncrona que obtenga un Pokémon por ID o nombre. Ten en cuenta que PokeAPI rechaza nombres en mayúsculas (`"Pikachu"` devuelve HTTP 404), por lo que conviene normalizar el identificador antes de construir la URL. Además, las redes fallan: distingue entre un error **definitivo** (404, no tiene sentido reintentar) y uno **transitorio** (fallo de red, HTTP 5xx o 429), que se reintenta con espera exponencial (*exponential backoff*, visto en la Unidad VI):

```typescript
class PokemonNotFoundError extends Error {}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPokemon(
  identifier: string | number,
  maxAttempts: number = 3
): Promise<Pokemon> {
  // TODO: Implementar
  // 1. Normalizar identifier (trim + toLowerCase) y construir la URL con encodeURIComponent
  // 2. Bucle de intentos (1..maxAttempts) con try / catch:
  //    - fetch a la API
  //    - si status es 404, lanzar PokemonNotFoundError (no se reintenta)
  //    - si !response.ok, lanzar un Error con el código HTTP
  //    - convertir a JSON y transformar con transformPokemon()
  // 3. En el catch: si es PokemonNotFoundError o ya no quedan intentos, relanzar el error
  //    (sin console.error: quien llama decide cómo registrarlo)
  // 4. Si no, esperar 300 * 2 ** (attempt - 1) ms con sleep() y reintentar
}
```

**Caso de prueba esperado:**
- `await fetchPokemon('Pikachu')` debe retornar el objeto `Pokemon` de Pikachu (`id: 25`, `speed: 90`).
- `await fetchPokemon('no-existe-99999')` debe lanzar un `PokemonNotFoundError` de inmediato, sin reintentos.
- Ante un fallo de red, debe imprimir `🔁 Reintento ...` hasta `maxAttempts` y luego relanzar el error.

<details>
<summary>💡 Ver solución</summary>

```typescript
class PokemonNotFoundError extends Error {}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPokemon(
  identifier: string | number,
  maxAttempts: number = 3
): Promise<Pokemon> {
  const normalized = String(identifier).trim().toLowerCase();
  const url = `https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(normalized)}`;

  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);

      // Un 404 es definitivo: reintentar no cambiará el resultado
      if (response.status === 404) {
        throw new PokemonNotFoundError(`Pokémon no encontrado: ${identifier}`);
      }
      if (!response.ok) {
        throw new Error(`Error HTTP ${response.status} al obtener ${identifier}`);
      }

      const data = (await response.json()) as PokemonAPIResponse;
      return transformPokemon(data);
    } catch (error) {
      if (error instanceof PokemonNotFoundError || attempt >= maxAttempts) {
        throw error; // Quien llama decide cómo registrar el error
      }

      // Fallo transitorio (red o HTTP 5xx/429): espera exponencial y reintenta
      const delay = 300 * 2 ** (attempt - 1);
      console.warn(`🔁 Reintento ${attempt}/${maxAttempts - 1} para "${identifier}" en ${delay}ms`);
      await sleep(delay);
    }
  }
}
```
</details>

### Paso 2.2: Carga múltiple concurrente (`Promise.all`)

**EJERCICIO 3:** Implementa una función que obtenga múltiples Pokémon de forma **concurrente** (lanzando todas las peticiones de entrada/salida al mismo tiempo en el Event Loop en lugar de esperar una por una):

```typescript
async function fetchMultiplePokemon(
  identifiers: (string | number)[]
): Promise<Pokemon[]> {
  // TODO: Usar map() + Promise.all() para lanzar todas las peticiones concurrentemente
}
```

> [!WARNING]
> Nunca uses `identifiers.forEach(async (id) => ...)` cuando necesites esperar resultados: `forEach` ignora las promesas que devuelve el *callback*. Usa `.map()` combinado con `Promise.all()` o `Promise.allSettled()` para ejecución concurrente, o `for...of` cuando requieras ejecución secuencial estricta.

**Caso de prueba esperado:** `await fetchMultiplePokemon([1, 4, 7])` retorna un arreglo de 3 elementos (`bulbasaur`, `charmander`, `squirtle`) en aproximadamente el tiempo de la petición más lenta, no la suma de las tres.

<details>
<summary>💡 Ver solución</summary>

```typescript
async function fetchMultiplePokemon(
  identifiers: (string | number)[]
): Promise<Pokemon[]> {
  return Promise.all(identifiers.map((id) => fetchPokemon(id)));
}
```
</details>

### Paso 2.3: Carga múltiple resiliente (`Promise.allSettled`)

Con `Promise.all()`, si un solo Pokémon falla, **todo el lote falla**. En un torneo real conviene descartar los registros inválidos con una advertencia y continuar con los válidos.

**EJERCICIO 4:** Implementa `fetchMultiplePokemonResilient` usando `Promise.allSettled()`:

```typescript
async function fetchMultiplePokemonResilient(
  identifiers: (string | number)[]
): Promise<Pokemon[]> {
  // TODO:
  // 1. Ejecutar Promise.allSettled() sobre identifiers.map(...)
  // 2. Recorrer los resultados:
  //    - Si status es "fulfilled", agregar value al resultado
  //    - Si status es "rejected", mostrar una advertencia con console.warn()
  // 3. Retornar únicamente los Pokémon válidos
}
```

**Caso de prueba esperado:** `await fetchMultiplePokemonResilient([1, 'no-existe-99999', 25])` imprime una advertencia para `'no-existe-99999'` y retorna un arreglo con `bulbasaur` y `pikachu` (longitud 2).

<details>
<summary>💡 Ver solución</summary>

```typescript
async function fetchMultiplePokemonResilient(
  identifiers: (string | number)[]
): Promise<Pokemon[]> {
  const results = await Promise.allSettled(
    identifiers.map((id) => fetchPokemon(id))
  );

  const validPokemon: Pokemon[] = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      validPokemon.push(result.value);
    } else {
      const reason =
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason);
      console.warn(`⚠️ No se pudo cargar "${identifiers[index]}": ${reason}`);
    }
  });

  return validPokemon;
}
```
</details>

---

## 🧬 Parte 3: Programación Genérica — Comparación y Caché

### Paso 3.1: Comparador genérico

**EJERCICIO 5:** Crea una clase genérica para comparar cualquier tipo de valor (`Comparator<T>` será utilizada más adelante por el simulador de batallas y por el torneo):

```typescript
class Comparator<T> {
  // TODO: Implementar
  // - Atributo privado compareFunction: (a: T, b: T) => number
  // - Constructor: recibe una función de comparación (negativo si a < b, 0 si son iguales, positivo si a > b)
  // - Método max(a: T, b: T): T → retorna el mayor de dos elementos
  // - Método min(a: T, b: T): T → retorna el menor de dos elementos
  // - Método sort(items: T[]): T[] → ordena una copia del arreglo sin modificar el original
}
```

<details>
<summary>💡 Ver solución</summary>

```typescript
class Comparator<T> {
  private compareFunction: (a: T, b: T) => number;

  constructor(compareFunction: (a: T, b: T) => number) {
    this.compareFunction = compareFunction;
  }

  max(a: T, b: T): T {
    return this.compareFunction(a, b) > 0 ? a : b;
  }

  min(a: T, b: T): T {
    return this.compareFunction(a, b) < 0 ? a : b;
  }

  sort(items: T[]): T[] {
    return [...items].sort(this.compareFunction);
  }
}
```
</details>

### Paso 3.2: Selector de estadísticas genérico

**EJERCICIO 6:** Crea una función genérica para leer propiedades de forma segura y úsala para construir comparadores de Pokémon por estadística:

```typescript
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

function comparePokemonByStat(
  stat: PokemonStat
): (a: Pokemon, b: Pokemon) => number {
  // TODO: Retornar una función que compare a y b usando getProperty()
}
```

<details>
<summary>💡 Ver solución</summary>

```typescript
function comparePokemonByStat(
  stat: PokemonStat
): (a: Pokemon, b: Pokemon) => number {
  return (a: Pokemon, b: Pokemon) => {
    return getProperty(a, stat) - getProperty(b, stat);
  };
}
```
</details>

### Paso 3.3: Caché genérico con métricas

**EJERCICIO 7:** Implementa una clase `Cache<K, V>` que envuelva un `Map<K, V>` y además registre estadísticas reales de uso (`hits`, `misses` y tasa de aciertos `hitRate`):

```typescript
interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRate: string;
}

class Cache<K, V> {
  private cache: Map<K, V>;
  private hits: number = 0;
  private misses: number = 0;

  constructor() {
    this.cache = new Map();
  }

  // TODO: Implementar métodos:
  // - get(key: K): V | undefined → si existe la clave, incrementa hits y retorna el valor; si no, incrementa misses y retorna undefined
  // - set(key: K, value: V): void → almacena o actualiza un par clave-valor
  // - has(key: K): boolean → verifica si la clave existe sin alterar métricas
  // - delete(key: K): boolean → elimina una clave específica
  // - clear(): void → limpia el Map y reinicia hits y misses a 0
  // - size(): number → retorna la cantidad de elementos almacenados
  // - getStats(): CacheStats → retorna { hits, misses, size, hitRate }
}
```

<details>
<summary>💡 Ver solución</summary>

```typescript
class Cache<K, V> {
  private cache: Map<K, V>;
  private hits: number = 0;
  private misses: number = 0;

  constructor() {
    this.cache = new Map();
  }

  get(key: K): V | undefined {
    if (this.cache.has(key)) {
      this.hits++;
      return this.cache.get(key);
    }
    this.misses++;
    return undefined;
  }

  set(key: K, value: V): void {
    this.cache.set(key, value);
  }

  has(key: K): boolean {
    return this.cache.has(key);
  }

  delete(key: K): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  size(): number {
    return this.cache.size;
  }

  getStats(): CacheStats {
    const total = this.hits + this.misses;
    const hitRate =
      total === 0 ? '0.0%' : `${((this.hits / total) * 100).toFixed(1)}%`;

    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
      hitRate,
    };
  }
}
```
</details>

---

## ⚔️ Parte 4: Integración — Servicio, Batallas y Torneo

### Paso 4.1: `PokemonService` con caché de promesas en vuelo

Considera la llamada `getBatch([1, 25, 1, 4, 25])`. Si el caché solo guardara valores `Pokemon` **después** de que termine el `await fetchPokemon()`, las 5 llamadas en `Promise.all` consultarían el caché en el mismo instante inicial y todas verían un caché vacío, disparando 5 peticiones HTTP en lugar de 3.

La solución estándar es almacenar en el caché la **`Promise<Pokemon>` en curso** en el mismo momento en que se inicia la petición (y eliminarla si falla para permitir reintentos). Además, al normalizar las claves como `string` en minúsculas e indexar tanto por `id` como por `name`, consultar `25`, `'25'` o `'Pikachu'` reutiliza exactamente la misma entrada.

**EJERCICIO 8:** Implementa `PokemonService`:

```typescript
class PokemonService {
  private cache: Cache<string, Promise<Pokemon>>;

  constructor() {
    this.cache = new Cache();
  }

  private normalizeKey(identifier: string | number): string {
    return String(identifier).trim().toLowerCase();
  }

  async getPokemon(identifier: string | number): Promise<Pokemon> {
    // TODO:
    // 1. Normalizar clave y consultar this.cache.get(key)
    // 2. Si existe promesa en caché, imprimir "✅ Cache hit" y retornarla
    // 3. Si no existe, crear la promesa con fetchPokemon(key):
    //    - Al resolver: registrar también String(pokemon.id) y pokemon.name.toLowerCase()
    //    - Al rechazar: borrar key del caché (this.cache.delete(key)) y relanzar el error
    // 4. Guardar la promesa en caché ANTES de retornarla
  }

  async getBatch(identifiers: (string | number)[]): Promise<Pokemon[]> {
    // TODO: Ejecutar getPokemon en paralelo con Promise.all()
  }

  async getBatchResilient(identifiers: (string | number)[]): Promise<Pokemon[]> {
    // TODO: Igual que getBatch, pero usando Promise.allSettled() para omitir fallos
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheSize(): number {
    return this.cache.size();
  }

  getCacheStats(): CacheStats {
    return this.cache.getStats();
  }
}
```

**Caso de prueba esperado:**
- `await service.getBatch([1, 25, 1, 4, 25])` debe imprimir exactamente **3** líneas `🌐 Fetching` (`1`, `25`, `4`) y **2** líneas `✅ Cache hit` (`1`, `25`).
- Una llamada posterior `await service.getPokemon('Pikachu')` debe imprimir `✅ Cache hit: Pikachu` sin realizar ninguna petición HTTP.

<details>
<summary>💡 Ver solución</summary>

```typescript
class PokemonService {
  private cache: Cache<string, Promise<Pokemon>>;

  constructor() {
    this.cache = new Cache();
  }

  private normalizeKey(identifier: string | number): string {
    return String(identifier).trim().toLowerCase();
  }

  async getPokemon(identifier: string | number): Promise<Pokemon> {
    const key = this.normalizeKey(identifier);
    const cached = this.cache.get(key);

    if (cached) {
      console.log(`✅ Cache hit: ${identifier}`);
      return cached;
    }

    console.log(`🌐 Fetching: ${identifier}`);
    const requestPromise = fetchPokemon(key)
      .then((pokemon) => {
        this.cache.set(String(pokemon.id), requestPromise);
        this.cache.set(pokemon.name.toLowerCase(), requestPromise);
        return pokemon;
      })
      .catch((error) => {
        this.cache.delete(key);
        throw error;
      });

    this.cache.set(key, requestPromise);
    return requestPromise;
  }

  async getBatch(identifiers: (string | number)[]): Promise<Pokemon[]> {
    return Promise.all(identifiers.map((id) => this.getPokemon(id)));
  }

  async getBatchResilient(identifiers: (string | number)[]): Promise<Pokemon[]> {
    const results = await Promise.allSettled(
      identifiers.map((id) => this.getPokemon(id))
    );

    const validPokemon: Pokemon[] = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        validPokemon.push(result.value);
      } else {
        const reason =
          result.reason instanceof Error
            ? result.reason.message
            : String(result.reason);
        console.warn(`⚠️ Omitiendo "${identifiers[index]}": ${reason}`);
      }
    });

    return validPokemon;
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheSize(): number {
    return this.cache.size();
  }

  getCacheStats(): CacheStats {
    return this.cache.getStats();
  }
}
```
</details>

### Paso 4.2: Sistema de batallas

**EJERCICIO 9:** Implementa `BattleSimulator` utilizando el `Comparator<Pokemon>` de la Parte 3 para decidir qué Pokémon ataca primero según su velocidad (`speed`).

> [!IMPORTANT]
> Asegúrate de actualizar el **HP** *Hit Points* real de cada combatiente dentro del bucle de turnos. Un error clásico consiste en copiar los valores de `hp` en variables primitivas separadas y olvidarse de cuál pertenece a cada Pokémon al determinar el ganador.

```typescript
interface BattleResult {
  winner: Pokemon;
  loser: Pokemon;
  rounds: number;
  summary: string;
}

class BattleSimulator {
  private speedComparator: Comparator<Pokemon>;

  constructor() {
    this.speedComparator = new Comparator<Pokemon>(
      comparePokemonByStat('speed')
    );
  }

  battle(p1: Pokemon, p2: Pokemon): BattleResult {
    // TODO: Implementar batalla por turnos:
    // 1. Usar this.speedComparator.max(p1, p2) para elegir quién ataca primero
    // 2. Mantener objetos locales { pokemon, hp } para attacker y defender
    // 3. En cada turno (hasta maxRounds = 50):
    //    - daño = Math.max(1, (atk * atk / (atk + def)) * 0.5), con atk y def del atacante y defensor
    //    - restar daño a defender.hp e incrementar rounds
    //    - si defender.hp <= 0, detener el bucle
    //    - intercambiar attacker y defender
    // 4. Al terminar, el ganador es quien conserve mayor hp restante
  }
}
```

**Caso de prueba esperado:** en una batalla entre Bulbasaur (`id: 1`) y Charizard (`id: 6`), Charizard debe vencer rápidamente gracias a su mayor velocidad, ataque y HP.

<details>
<summary>💡 Ver solución</summary>

```typescript
interface BattleResult {
  winner: Pokemon;
  loser: Pokemon;
  rounds: number;
  summary: string;
}

class BattleSimulator {
  private speedComparator: Comparator<Pokemon>;

  constructor() {
    this.speedComparator = new Comparator<Pokemon>(
      comparePokemonByStat('speed')
    );
  }

  battle(p1: Pokemon, p2: Pokemon): BattleResult {
    let rounds = 0;
    const maxRounds = 50; // Evitar batallas infinitas

    const first = this.speedComparator.max(p1, p2);
    const second = first === p1 ? p2 : p1;

    let attacker = { pokemon: first, hp: first.hp };
    let defender = { pokemon: second, hp: second.hp };

    while (attacker.hp > 0 && defender.hp > 0 && rounds < maxRounds) {
      // Fórmula proporcional: la defensa reduce el daño sin anularlo
      const damage = Math.max(
        1,
        ((attacker.pokemon.attack * attacker.pokemon.attack) /
          (attacker.pokemon.attack + defender.pokemon.defense)) * 0.5
      );
      defender.hp -= damage;
      rounds++;

      if (defender.hp <= 0) {
        break;
      }

      [attacker, defender] = [defender, attacker];
    }

    const winner =
      attacker.hp >= defender.hp ? attacker.pokemon : defender.pokemon;
    const loser =
      winner === attacker.pokemon ? defender.pokemon : attacker.pokemon;

    return {
      winner,
      loser,
      rounds,
      summary: `${winner.name} venció a ${loser.name} en ${rounds} rondas!`,
    };
  }
}
```
</details>

### Paso 4.3: Torneo completo

**EJERCICIO 10 (Desafío Final):** Implementa la clase `Tournament` integrando la carga concurrente y resiliente de `PokemonService`, la ordenación mediante `Comparator<Pokemon>` para mostrar un ranking previo por ataque, y las rondas eliminatorias hasta coronar al campeón:

```typescript
class Tournament {
  private service: PokemonService;
  private simulator: BattleSimulator;
  private attackComparator: Comparator<Pokemon>;

  constructor(service: PokemonService, simulator: BattleSimulator) {
    this.service = service;
    this.simulator = simulator;
    this.attackComparator = new Comparator<Pokemon>(
      comparePokemonByStat('attack')
    );
  }

  async runTournament(pokemonIds: (string | number)[]): Promise<Pokemon> {
    // TODO:
    // 1. Obtener competidores con this.service.getBatchResilient(pokemonIds)
    // 2. Validar que competitors.length > 0; si no, lanzar un Error
    // 3. Mostrar un ranking previo ordenado por ataque usando this.attackComparator.sort()
    // 4. Ejecutar rondas eliminatorias emparejando de dos en dos (si es impar, el último pasa directo)
    // 5. Retornar al campeón
  }
}
```

<details>
<summary>💡 Ver solución</summary>

```typescript
class Tournament {
  private service: PokemonService;
  private simulator: BattleSimulator;
  private attackComparator: Comparator<Pokemon>;

  constructor(service: PokemonService, simulator: BattleSimulator) {
    this.service = service;
    this.simulator = simulator;
    this.attackComparator = new Comparator<Pokemon>(
      comparePokemonByStat('attack')
    );
  }

  async runTournament(pokemonIds: (string | number)[]): Promise<Pokemon> {
    console.log('🏆 Iniciando torneo...');

    let competitors = await this.service.getBatchResilient(pokemonIds);

    if (competitors.length === 0) {
      throw new Error('No hay competidores válidos para iniciar el torneo.');
    }

    console.log(`📋 ${competitors.length} competidores registrados\n`);

    const rankedByAttack = this.attackComparator.sort(competitors).reverse();
    console.log('📊 Ranking previo por ataque:');
    rankedByAttack.forEach((p, idx) => {
      console.log(`  ${idx + 1}. ${p.name} (ATK: ${p.attack}, HP: ${p.hp}, SPD: ${p.speed})`);
    });

    let round = 1;

    while (competitors.length > 1) {
      console.log(`\n⚔️ RONDA ${round}`);
      const nextRound: Pokemon[] = [];

      for (let i = 0; i < competitors.length; i += 2) {
        if (i + 1 < competitors.length) {
          const p1 = competitors[i];
          const p2 = competitors[i + 1];

          console.log(`  ${p1.name} vs ${p2.name}`);
          const result = this.simulator.battle(p1, p2);
          console.log(`    ✅ ${result.summary}`);

          nextRound.push(result.winner);
        } else {
          console.log(`  ${competitors[i].name} pasa automáticamente`);
          nextRound.push(competitors[i]);
        }
      }

      competitors = nextRound;
      round++;
    }

    const champion = competitors[0];
    console.log(`\n🎉 ¡${champion.name} es el CAMPEÓN!`);
    return champion;
  }
}
```
</details>

---

## ✅ Parte 5: Experimentos Medidos y Prueba Completa

Ejecuta el bloque `main()` completo para medir con `console.time()` las diferencias reales entre ejecución secuencial, ejecución concurrente, deduplicación en vuelo y caché caliente:

```typescript
async function main() {
  try {
    // Experimento 1: Secuencial vs. Concurrente
    console.log('=== EXPERIMENTO 1: SECUENCIAL VS. CONCURRENTE ===');
    const sampleIds = [1, 4, 7, 25];

    console.time('Carga secuencial');
    for (const id of sampleIds) {
      await fetchPokemon(id);
    }
    console.timeEnd('Carga secuencial');

    console.time('Carga concurrente');
    await fetchMultiplePokemon(sampleIds);
    console.timeEnd('Carga concurrente');

    // Experimento 2: Deduplicación concurrente y normalización de claves en caché
    console.log('\n=== EXPERIMENTO 2: DEDUPLICACIÓN Y CACHÉ ===');
    const service = new PokemonService();

    // [1, 25, 1, 4, 25] debe generar exactamente 3 fetches y 2 cache hits
    await service.getBatch([1, 25, 1, 4, 25]);
    // Como 25 ya fue resuelto, 'Pikachu' también debe dar cache hit
    await service.getPokemon('Pikachu');
    console.log('Estadísticas tras Experimento 2:', service.getCacheStats());

    // Experimento 3: Torneo completo resiliente (con un ID inválido incluido)
    console.log('\n=== EXPERIMENTO 3: TORNEO 1 (CACHÉ PARCIAL) ===');
    const simulator = new BattleSimulator();
    const tournament = new Tournament(service, simulator);

    const pokemonIdsWithInvalid: (string | number)[] = [
      1,
      4,
      7,
      25,
      'no-existe-99999',
      6,
      9,
      94,
      130,
    ];

    console.time('Torneo 1 (caché fría/parcial)');
    const champion1 = await tournament.runTournament(pokemonIdsWithInvalid);
    console.timeEnd('Torneo 1 (caché fría/parcial)');

    console.log('\n📊 Estadísticas del campeón:', champion1);
    console.log('Estadísticas de caché tras Torneo 1:', service.getCacheStats());

    // Experimento 4: Segundo torneo con caché caliente
    console.log('\n=== EXPERIMENTO 4: TORNEO 2 (CACHÉ CALIENTE) ===');
    const validIds: (string | number)[] = [1, 4, 7, 25, 6, 9, 94, 130];

    console.time('Torneo 2 (caché caliente)');
    await tournament.runTournament(validIds);
    console.timeEnd('Torneo 2 (caché caliente)');

    console.log('Estadísticas finales de caché:', service.getCacheStats());
  } catch (error) {
    console.error('Error en la ejecución:', error);
  }
}

main();
```

---

## 🌟 Desafíos Opcionales (Bonus)

### Bonus 1: Timeout limpio sin fuga de temporizador (`Promise.race`)

Cuando implementas un *timeout* con `Promise.race()`, si la promesa principal responde antes del tiempo límite, el `setTimeout` sigue activo en memoria hasta expirar (en Node.js puede mantener el proceso abierto innecesariamente). Límpialo siempre en `.finally()`:

```typescript
function fetchWithTimeout<T>(
  promise: Promise<T>,
  timeout: number = 5000
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<T>((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`Timeout después de ${timeout}ms`));
    }, timeout);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  });
}
```

> [!TIP]
> Aunque `Promise.race()` rechaza la promesa al cumplirse el tiempo límite, no cancela la petición de red subyacente. En código moderno con `fetch()`, puedes usar `fetch(url, { signal: AbortSignal.timeout(3000) })` para abortar realmente la conexión HTTP.

### Bonus 2: Torneo aleatorio de la primera generación

Consulta `https://pokeapi.co/api/v2/pokemon?limit=151` para obtener la lista de los 151 Pokémon originales (`results: Array<{ name: string; url: string }>`), selecciona 8 nombres al azar sin repetir y pásalos directamente a `tournament.runTournament(nombresAleatorios)`.

### Bonus 3: Reintentos genéricos y ventajas de tipo

1. Extrae la lógica de reintentos de `fetchPokemon` a una función genérica `retry<T>(fn, maxAttempts)` reutilizable para cualquier petición.
2. Agrega una tabla de multiplicadores por tipo (`fire` vs `grass`, `water` vs `fire`, etc.) dentro de `BattleSimulator` para que las batallas no dependan únicamente de estadísticas base.

---

## Preguntas de Reflexión

1. **Tiempos medidos:** según los resultados de tu Experimento 1 (`console.time`), ¿cuánto más rápida fue la carga concurrente frente a la secuencial? Recuerda que JavaScript sigue siendo monohilo: ¿por qué mejora el tiempo total en tareas **I/O-bound**?
2. **Deduplicación en vuelo:** ¿por qué `getBatch([1, 25, 1, 4, 25])` habría ejecutado 5 peticiones reales si hubiéramos guardado el objeto `Pokemon` en caché después del `await` en lugar de guardar la `Promise<Pokemon>` antes de esperar?
3. **`Promise.all()` vs. `Promise.allSettled()`:** ¿en qué situaciones de negocio conviene abortar todo el lote (`Promise.all`) y en cuáles conviene continuar descartando los elementos fallidos (`Promise.allSettled`)?
4. **Reutilización con genéricos:** ¿qué ventaja aporta haber diseñado `Comparator<T>` y `Cache<K, V>` como clases genéricas independientes del modelo `Pokemon`?
5. **Realismo en el simulador:** ¿qué mejoras introducirías en `BattleSimulator` (por ejemplo: ataques especiales, golpes críticos, tabla de tipos o sembrado del torneo ordenado por estadísticas)?
