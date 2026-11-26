// PRÁCTICA: TORNEO POKÉMON ASÍNCRONO
// SOLUCIÓN COMPLETA

// PARTE 1: TIPOS E INTERFACES
// ------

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

// Resultado de batalla
interface BattleResult {
  winner: Pokemon;
  loser: Pokemon;
  rounds: number;
  summary: string;
}

// Métricas de rendimiento del caché
interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRate: string;
}

// PARTE 1: TRANSFORMACIÓN DE DATOS
// ------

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

// PARTE 2: PROGRAMACIÓN ASÍNCRONA - FETCHING
// ------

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

async function fetchMultiplePokemon(
  identifiers: (string | number)[]
): Promise<Pokemon[]> {
  return Promise.all(identifiers.map((id) => fetchPokemon(id)));
}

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

// PARTE 3: PROGRAMACIÓN GENÉRICA
// ------

// Clase Comparador Genérico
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

// Función genérica para obtener propiedades
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

// Función para comparar Pokémon por estadística
function comparePokemonByStat(
  stat: PokemonStat
): (a: Pokemon, b: Pokemon) => number {
  return (a: Pokemon, b: Pokemon) => {
    return getProperty(a, stat) - getProperty(b, stat);
  };
}

// Caché Genérico con métricas de aciertos y fallos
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

// PARTE 4: SERVICIOS Y SIMULACIÓN
// ------

// Servicio Pokémon con caché de promesas en vuelo (evita peticiones duplicadas en paralelo)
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
        // Indexamos también por ID numérico y nombre canónico
        this.cache.set(String(pokemon.id), requestPromise);
        this.cache.set(pokemon.name.toLowerCase(), requestPromise);
        return pokemon;
      })
      .catch((error) => {
        // Si la petición falla, eliminamos la entrada para permitir reintentos
        this.cache.delete(key);
        throw error;
      });

    // Guardamos la promesa de inmediato antes de resolver para deduplicar llamadas concurrentes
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

// Simulador de Batallas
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

    // Determinar quién ataca primero usando Comparator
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

      // Intercambiar roles para el siguiente turno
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

// PARTE 5: SISTEMA DE TORNEO
// ------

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

    // Carga concurrente y resiliente mediante PokemonService
    let competitors = await this.service.getBatchResilient(pokemonIds);

    if (competitors.length === 0) {
      throw new Error('No hay competidores válidos para iniciar el torneo.');
    }

    console.log(`📋 ${competitors.length} competidores registrados\n`);

    // Mostrar ranking previo por ataque usando Comparator.sort() sin mutar el orden del cuadro
    const rankedByAttack = this.attackComparator.sort(competitors).reverse();
    console.log('📊 Ranking previo por ataque:');
    rankedByAttack.forEach((p, idx) => {
      console.log(`  ${idx + 1}. ${p.name} (ATK: ${p.attack}, HP: ${p.hp}, SPD: ${p.speed})`);
    });

    let round = 1;

    while (competitors.length > 1) {
      console.log(`\n⚔️ RONDA ${round}`);
      const nextRound: Pokemon[] = [];

      // Emparejar competidores
      for (let i = 0; i < competitors.length; i += 2) {
        if (i + 1 < competitors.length) {
          const p1 = competitors[i];
          const p2 = competitors[i + 1];

          console.log(`  ${p1.name} vs ${p2.name}`);
          const result = this.simulator.battle(p1, p2);
          console.log(`    ✅ ${result.summary}`);

          nextRound.push(result.winner);
        } else {
          // Número impar: pasa automáticamente a la siguiente ronda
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

// BONUS: TIMEOUT LIMPIO SIN FUGA DE TEMPORIZADOR
// ------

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

// MAIN: EXPERIMENTOS Y PRUEBA COMPLETA
// ------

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

    // Demostración breve del Bonus fetchWithTimeout (verifica limpieza del timer)
    const fastPokemon = await fetchWithTimeout(fetchPokemon(150), 3000);
    console.log(`\n🌟 Bonus fetchWithTimeout: ${fastPokemon.name} cargado a tiempo.`);
  } catch (error) {
    console.error('Error en la ejecución:', error);
  }
}

main();

export {};
