// Palabras en español (de EE. UU., de tú) para las páginas de maestros, métodos y afirmaciones de la Palabra.
// La estructura (rutas, versículos, páginas relacionadas, funciones de la app) está en site/content/teachers.mjs;
// aquí van solo las palabras. {{V:REF}} y {{Q:REF}} pegan la Reina-Valera 1909 guardada; {{HONEST}} la línea honesta.

export const words = ({ F, FEAT, app }) => {
  const PRICE = `<p>{{stores.line}} Es gratis para descargar, con una versión gratis que sigue gratis. Un plan cuesta ${F.monthly} al mes o ${F.yearly} al año: sin prueba, sin anuncios, y se cancela cuando quieras desde la pantalla de pago.</p>`;
  return {
    dates: { published: "2026-11-29", updated: "2026-11-29", publishedText: "29 nov 2026", updatedText: "29 nov 2026" },
    groups: { nev: "Mentalidad: Neville Goddard y la ley de la asunción", hicks: "Mentalidad: Abraham-Hicks", meth: "Mentalidad: métodos para manifestar", faith: "Por la mañana" },
    price: PRICE,
    get: `<p><strong><a href="#get-the-app">Descarga Peace Be Still gratis en el App Store o en Google Play</a></strong> y pruébalo esta noche: tu primera Imagination Night es gratis, y las noches se escuchan en español.</p>`,
    feat: { ...FEAT.es, own: `<li><strong>${app("ownNight.title")}</strong> (plan de pago): escribe tu propio momento y escúchalo leído en voz baja mientras te duermes.</li>` },
    honest: `<p class="muted">Es una práctica para tu propia mente, no la promesa de ningún resultado. No reemplaza el trabajo, los consejos de dinero, la atención médica ni las decisiones de otras personas.</p>`,
    noLink: {
      nev: `<p class="muted">Aquí nombramos a Neville Goddard solo para explicar una enseñanza pública. Peace Be Still no tiene ningún vínculo con sus herederos ni con ninguna editorial de su obra, y no cuenta con su respaldo.</p>`,
      ah: `<p class="muted">Aquí nombramos a Abraham-Hicks solo para explicar una enseñanza pública. Peace Be Still no tiene ningún vínculo con Esther Hicks, Abraham-Hicks Publications ni ninguna editorial de la obra, y no cuenta con su respaldo. Abraham-Hicks es una marca registrada de su dueño.</p>`,
    },
    bridge: `Peace Be Still es una sola app con dos puertas: Mentalidad, para imaginar de noche lo que esperas y decirlo en voz alta por la mañana, y Palabra de Dios, con la Biblia Reina-Valera 1909 completa. En la puerta de Mentalidad, la Palabra entra solo si tú quieres: activa <strong>${app("journeys.scripture.title")}</strong> y un versículo de la Reina-Valera 1909 se suma a tu frase de la mañana y a las respuestas del chat.`,
    faithApp: (lead) => ["Dilo cada mañana con Peace Be Still", `<p>${lead}</p>
<ul>
<li><strong>Morning Word:</strong> una declaración cada día unida a un versículo de la Reina-Valera 1909, gratis todos los días.</li>
<li><strong>La Biblia Reina-Valera 1909 completa</strong> para leer en tu teléfono, en español.</li>
<li><strong>Chat bíblico:</strong> haz una pregunta y recibe una respuesta corta con el versículo, marcada como IA cada vez; lo gratis es un chat al día de hasta ${F.free} mensajes (de 13 a 17 años: una respuesta de la IA al día).</li>
</ul>
${PRICE}
<p><strong><a href="#get-the-app">Descarga Peace Be Still gratis en el App Store o en Google Play</a></strong>.</p>`],
    src: {
      nev: [["Neville Goddard, Wikipedia en inglés (leído el 29 nov 2026)", "https://en.wikipedia.org/wiki/Neville_Goddard"]],
      ah: [["Abraham-Hicks Publications, el sitio de la propia enseñanza, en inglés (leído el 29 nov 2026)", "https://www.abraham-hicks.com/"]],
      esther: [["Esther Hicks, Wikipedia en inglés (leído el 29 nov 2026)", "https://en.wikipedia.org/wiki/Esther_Hicks"]],
      n369: [["HowStuffWorks: el método 369, en inglés (leído el 29 nov 2026)", "https://science.howstuffworks.com/science-vs-myth/extrasensory-perceptions/369-method.htm"]],
      whisper: [["Bustle: el método del susurro, en inglés (leído el 29 nov 2026)", "https://www.bustle.com/life/whisper-method-manifestation-technique"]],
      kjv: [["Reina-Valera 1909 (dominio público), citada palabra por palabra del texto guardado, eBible.org", "https://ebible.org/find/details.php?id=spaRV1909"]],
    },
  };
};

export const pages = {
  "what-is-the-law-of-assumption": {
    slug: "que-es-la-ley-de-la-asuncion",
    indexLabel: "¿Qué es la ley de la asunción?",
    indexNote: "La idea de Neville Goddard en palabras sencillas, y cómo practicarla.",
    title: "¿Qué es la ley de la asunción? Significado y cómo practicarla",
    description: "La ley de la asunción de Neville Goddard: asume el sentimiento del deseo cumplido y vive desde ahí. Qué significa, en qué se distingue y cómo empezar hoy.",
    h1: "¿Qué es la ley de la asunción? El significado, en palabras sencillas",
    definition: "La ley de la asunción es la idea, enseñada por el conferencista Neville Goddard (1905-1972), de que lo que das por cierto sobre ti y tu vida, y sigues dando por cierto, moldea lo que vives. La práctica es imaginar una escena que pasaría después de cumplirse tu deseo, sentirla como real ahora y seguir viviendo desde ese sentimiento.",
    quick: "Elige un deseo, imagina una escena corta que pasaría después de que se cumpla, siéntela en primera persona como si estuviera pasando ahora, repítela mientras te duermes y vive tu día como la persona a quien ya le pasó.",
    bestFor: "quien ya oyó hablar de la ley de la asunción y quiere una forma tranquila y sencilla de empezar.",
    sections: [
      ["¿Qué significa la ley de la asunción?", `<p>Neville lo dijo en una frase que todavía se cita: <q>asume el sentimiento del deseo cumplido</q>. El peso está en el <strong>sentimiento</strong>, no en el esfuerzo. No estás pidiendo algo: estás imaginando desde el lugar de alguien que ya lo tiene.</p>
<ul>
<li><strong>Vivir en el final:</strong> pensar desde el deseo cumplido, no sobre él.</li>
<li><strong>Persistir:</strong> mantener la asunción aunque todavía no haya cambiado nada.</li>
<li><strong>El estado de somnolencia:</strong> Neville enseñaba que los minutos antes de dormir son el mejor momento para grabar una asunción (el método SATS).</li>
</ul>`],
      ["Ley de la asunción y ley de la atracción", `<p>Son primas cercanas y mucha gente las confunde. La ley de la atracción, como la enseñan Abraham-Hicks y El Secreto, habla de sintonizar con la vibración de lo que quieres. La ley de la asunción habla de un solo acto interior: dar por hecho que ya lo tienes, y persistir. Mucha gente practica las dos.</p>
<table><thead><tr><th></th><th>Ley de la asunción</th><th>Ley de la atracción</th></tr></thead><tbody>
<tr><td>Maestro principal</td><td>Neville Goddard</td><td>Abraham-Hicks, El Secreto</td></tr>
<tr><td>El acto central</td><td>Dar el deseo por cumplido</td><td>Sentirte bien y sintonizar con lo que quieres</td></tr>
<tr><td>El momento favorito</td><td>Justo antes de dormir</td><td>Cuando puedas sentirte mejor</td></tr>
</tbody></table>`],
      ["Cómo practicarla esta noche", `<ol>
<li>Escribe el deseo en una frase, como si ya fuera cierto.</li>
<li>Escribe la escena: una amiga que te felicita, una llave en una puerta nueva. Que sea corta.</li>
<li>Acuéstate, relájate hasta sentir sueño y repite la escena en primera persona.</li>
<li>Duérmete dentro de ella. Por la mañana, di una frase que esté de acuerdo con ella.</li>
</ol>
{{HONEST}}`],
    ],
    app: ["Practica la ley de la asunción con Peace Be Still", "La puerta de Mentalidad de Peace Be Still está hecha justo para esta práctica: escenas nocturnas susurradas como Living in the End, The Drowsy Moment e It Is Done, una frase para decir en voz alta por la mañana y un diario para tu escena. Puedes escuchar mientras te acuestas, descansas o te vas quedando dormido."],
    faq: [
      ["¿Quién creó la ley de la asunción?", "Es el nombre que la gente le da a la enseñanza de Neville Goddard, un conferencista y autor que enseñó en Estados Unidos desde los años treinta hasta los setenta."],
      ["¿La ley de la asunción es lo mismo que la ley de la atracción?", "No. La ley de la atracción trata de sintonizar lo que quieres con cómo te sientes; la ley de la asunción trata de dar por hecho que ya lo tienes y persistir en esa asunción. Mucha gente usa las dos."],
      ["¿Hay una app para la ley de la asunción?", "Peace Be Still tiene Imagination Nights susurradas para vivir en el final, el estado de somnolencia y la revisión, una frase diaria para decir en voz alta y un diario privado, en el App Store y en Google Play."],
    ],
  },
  "sats-method": {
    slug: "metodo-sats",
    indexLabel: "El método SATS",
    indexNote: "El estado parecido al sueño de Neville Goddard, paso a paso.",
    title: "Método SATS: el estado parecido al sueño, paso a paso",
    description: "SATS, el estado parecido al sueño, es el método de Neville Goddard: repetir una escena de tu deseo cumplido mientras te duermes. Cómo hacerlo, paso a paso.",
    h1: "El método SATS: el estado parecido al sueño, paso a paso",
    definition: "SATS son las siglas en inglés de «state akin to sleep», el estado parecido al sueño: ese momento relajado y adormilado justo antes de quedarte dormido. Neville Goddard enseñaba que ahí es cuando una asunción entra con más facilidad, así que el método SATS consiste en relajarte hasta ese estado y repetir una escena corta que da a entender que tu deseo ya se cumplió.",
    quick: "Acuéstate, relaja el cuerpo hasta sentirlo pesado y con sueño, repite una escena de tres segundos que pasaría después de cumplirse tu deseo (un abrazo, un apretón de manos, una frase como «no puedo creer que pasó») y quédate dormido dentro de ella.",
    bestFor: "quien manifiesta y prefiere practicar de noche, en la cama, con poco esfuerzo.",
    sections: [
      ["Cómo hacer el método SATS", `<ol>
<li><strong>Elige la escena.</strong> Algo que pasa después del deseo: alguien que te dice «felicidades», las llaves en tu mano. Lo bastante corta para repetirla.</li>
<li><strong>Relájate.</strong> Acuéstate, respira más despacio, deja que el cuerpo se ponga pesado.</li>
<li><strong>Repítela.</strong> Vuelve a vivir los mismos segundos en primera persona, como si estuvieras ahí.</li>
<li><strong>Siéntela.</strong> Deja que el alivio o la alegría sean reales. No tiene que ser nítida.</li>
<li><strong>Duérmete en ella.</strong> Si te quedas dormido a mitad de la escena, mejor.</li>
</ol>`],
      ["Preguntas comunes sobre SATS", `<ul>
<li><strong>¿Y si me duermo enseguida?</strong> No pasa nada: empieza la escena antes, o siéntate un poco.</li>
<li><strong>¿Cuánto tiempo?</strong> Muchos lo hacen unos minutos cada noche hasta que se siente natural, y luego paran.</li>
<li><strong>¿Y si la mente se me va?</strong> Vuelve a la escena con calma. Una guía susurrada ayuda.</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Haz SATS cada noche con Peace Be Still", "Las Imagination Nights de Peace Be Still están hechas para SATS: The Drowsy Moment te lleva al estado parecido al sueño, se lee una escena en voz baja y luego queda en silencio, con la pantalla oscura y un temporizador que baja el volumen. Solo dale play y escucha mientras te duermes."],
    faq: [
      ["¿Qué significa SATS?", "Son las siglas en inglés de «state akin to sleep», el estado parecido al sueño: el momento relajado y adormilado justo antes de dormir, como lo llamó Neville Goddard."],
      ["¿Puedo hacer SATS durante el día?", "Sí. Cualquier momento en que puedas acostarte y sentir sueño, como una siesta, funciona igual."],
      ["¿Hay una app de meditación SATS?", "Peace Be Still tiene sesiones nocturnas susurradas al estilo SATS, entre ellas The Drowsy Moment, con temporizador, en el App Store y en Google Play."],
    ],
  },
  "neville-goddard-revision": {
    slug: "revision-neville-goddard",
    indexLabel: "La revisión de Neville Goddard",
    indexNote: "Volver a vivir el día como te habría gustado, antes de dormir.",
    title: "La revisión de Neville Goddard: cómo revisar tu día",
    description: "La revisión es la técnica de Neville Goddard: antes de dormir, vuelves a vivir un momento del día como te habría gustado. Cómo hacerla, con un ejemplo.",
    h1: "La técnica de revisión de Neville Goddard: cómo revisar tu día",
    definition: "La revisión es una técnica que enseñaba Neville Goddard: al final del día, vuelves a vivir un momento que no salió como esperabas, pero esta vez lo imaginas saliendo como querías y lo sientes como real. La idea es no cargar con la versión vieja hasta mañana.",
    quick: "Antes de dormir, elige un momento de hoy, vívelo otra vez como te habría gustado (la respuesta amable, la buena noticia), siente el alivio y deja que esa sea la versión con la que te duermes.",
    bestFor: "quien repasa discusiones o malas noticias de noche y quiere un hábito más suave.",
    sections: [
      ["Cómo revisar un momento", `<ol>
<li>Elige un momento de hoy que todavía te duela.</li>
<li>Vive el comienzo tal como fue.</li>
<li>Cambia lo que pasó después: la respuesta que esperabas, el resultado que querías.</li>
<li>Quédate en la nueva versión hasta que se sienta tranquila.</li>
</ol>
<p>Ejemplo: tu jefa criticó un informe. En la revisión, la oyes decir «Está muy bien, gracias» y sientes que te relajas.</p>`],
      ["Revisar recuerdos más viejos", `<p>Algunas personas también usan la revisión con recuerdos de hace tiempo. Hazlo con suavidad. Si un recuerdo es doloroso o traumático, un consejero con licencia es la persona indicada para trabajarlo contigo.</p>
{{HONEST}}`],
    ],
    app: ["Revisa tu día de noche con Peace Be Still", "Peace Be Still tiene dos noches de revisión, Rewriting Today y Revising an Old Memory: una enseñanza corta, la escena leída en voz baja y luego silencio, para que escuches mientras descansas y reescribes el día."],
    faq: [
      ["¿Qué es la revisión en la ley de la asunción?", "Volver a vivir un momento como te habría gustado que pasara y sentir la nueva versión como real, casi siempre antes de dormir."],
      ["¿Cada cuánto debo revisar?", "Neville sugería hacerlo un hábito de cada noche, repasando el día antes de dormir."],
      ["¿Hay una meditación guiada de revisión?", "Peace Be Still tiene noches de revisión susurradas, Rewriting Today y Revising an Old Memory, en el App Store y en Google Play."],
    ],
  },
  "ladder-method": {
    slug: "metodo-de-la-escalera",
    indexLabel: "El método de la escalera",
    indexNote: "El experimento de la escalera de Neville Goddard, explicado.",
    title: "El método de la escalera: el experimento de Neville Goddard",
    description: "El método de la escalera, de Neville Goddard: imagina que subes una escalera mientras te dices que no. Qué muestra sobre la imaginación y cómo se usa.",
    h1: "El método de la escalera: lo que muestra el experimento de Neville Goddard",
    definition: "El método de la escalera viene de un experimento que describió Neville Goddard: te sientas en silencio e imaginas con detalle que subes una escalera, mientras te dices «no estoy subiendo una escalera». La gente lo usa para comprobar que una imagen vívida se queda más que las palabras, y luego apunta esa misma imaginación a una escena que espera.",
    quick: "Siéntate o acuéstate, imagina cada peldaño en primera persona, siente las manos y los pies sobre él, sigue diciendo que no estás subiendo y fíjate cuál de las dos cosas se siente real. Luego usa esa misma viveza en una escena de tu deseo cumplido.",
    bestFor: "quien duda de su imaginación y quiere una prueba sencilla antes de SATS o de escribir su guion.",
    sections: [
      ["Cómo hacer el método de la escalera", `<ol>
<li>Ponte cómodo y cierra los ojos.</li>
<li>Imagina una escalera frente a ti. Siente el metal frío de los peldaños en las manos.</li>
<li>Sube despacio, un peldaño a la vez, en primera persona.</li>
<li>Mientras subes, dite a ti mismo: «No estoy subiendo una escalera».</li>
<li>Fíjate a qué se aferra tu mente: a la imagen o a las palabras.</li>
</ol>`],
      ["Lo que la gente saca de esto", `<p>Casi todos descubren que gana la imagen. La lección que sacan es gastar menos esfuerzo repitiendo palabras que no sienten, y más en una sola escena vívida que se sienta verdadera.</p>
{{HONEST}}`],
    ],
    app: ["Crea esa escena vívida con Peace Be Still", "Después de la escalera, el siguiente paso es una escena vívida. Las Imagination Nights de Peace Be Still leen en voz baja una escena en primera persona, paso a paso, para que escuches, la imagines y descanses en ella."],
    faq: [
      ["¿Quién creó el método de la escalera?", "Viene de un experimento que Neville Goddard describió en sus conferencias y libros."],
      ["¿Para qué sirve el método de la escalera?", "Para comprobar que una imagen vívida y sentida pesa más que palabras que no crees, antes de imaginar tu deseo."],
      ["¿Una app puede ayudar con el método de la escalera?", "Las Imagination Nights susurradas de Peace Be Still te guían por escenas en primera persona a la hora de dormir, en el App Store y en Google Play."],
    ],
  },
  "neville-goddard-techniques": {
    slug: "tecnicas-de-neville-goddard",
    indexLabel: "Las técnicas de Neville Goddard",
    indexNote: "Todos los métodos de Neville en un lugar: SATS, revisión, escalera y más.",
    title: "Técnicas de Neville Goddard: cada método, explicado",
    description: "Las técnicas de Neville Goddard: vivir en el final, SATS, la revisión, la escalera, el amigo que te felicita y gracias de antemano. Cómo funciona cada una.",
    h1: "Las técnicas de Neville Goddard: todos los métodos en un solo lugar",
    definition: "Neville Goddard enseñó unas pocas técnicas sencillas de imaginación, todas basadas en una idea: da tu deseo por cumplido y siéntelo. Las más conocidas son vivir en el final, SATS (el estado parecido al sueño), la revisión, el experimento de la escalera, imaginar a un amigo que te felicita y dar las gracias como si ya estuviera hecho.",
    quick: "Empieza con una: vivir en el final (una escena corta de después de tu deseo), practicada en los minutos de sueño antes de dormir. Suma la revisión por la noche cuando un día sale mal.",
    bestFor: "quien quiere probar el método de Neville y escoger la técnica que mejor le queda.",
    sections: [
      ["Las técnicas, una por una", `<ul>
<li><strong>Vivir en el final:</strong> pensar desde el deseo cumplido, no sobre él.</li>
<li><strong>SATS:</strong> repetir una escena corta en el estado de sueño antes de dormir.</li>
<li><strong>La revisión:</strong> volver a vivir un momento difícil como te habría gustado.</li>
<li><strong>La escalera:</strong> una prueba que muestra que una imagen sentida gana a las palabras.</li>
<li><strong>El amigo que te felicita:</strong> imaginar a un amigo que oye tu noticia y se alegra.</li>
<li><strong>Gracias de antemano:</strong> sentir gratitud como si ya hubiera pasado.</li>
<li><strong>«Ya está hecho»:</strong> una frase corta, repetida con sueño hasta que se siente cierta.</li>
</ul>`],
      ["¿Con qué técnica empiezo?", `<p>Si te duermes fácil, SATS. Si te quedas despierto repasando el día, la revisión. Si dudas de que puedas imaginar, primero la escalera.</p>
{{HONEST}}`],
    ],
    app: ["Cada técnica de Neville, como una noche en Peace Be Still", "Peace Be Still tiene una Imagination Night para cada una: Living in the End, The Drowsy Moment, Rewriting Today, The Friend Who Congratulates You, Thank You, Already e It Is Done. Dale play, escucha y descansa."],
    faq: [
      ["¿Qué es el método de Neville Goddard?", "Dar tu deseo por cumplido y sentirlo, muchas veces en el estado de sueño antes de dormir, y persistir en esa asunción."],
      ["¿Cuál es la técnica de Neville más popular?", "SATS y vivir en el final, casi siempre practicadas juntas a la hora de dormir."],
      ["¿Hay una app con las técnicas de Neville Goddard?", "Peace Be Still tiene noches susurradas para vivir en el final, SATS, la revisión, el amigo que te felicita, gracias de antemano y ya está hecho, en el App Store y en Google Play. No tiene vínculo con los herederos de Neville Goddard."],
    ],
  },
  "abraham-hicks": {
    slug: "abraham-hicks-ensenanzas",
    indexLabel: "Las enseñanzas de Abraham-Hicks, explicadas",
    indexNote: "El vórtice, la escala emocional y las ideas principales, en palabras sencillas.",
    title: "Las enseñanzas de Abraham-Hicks en palabras sencillas",
    description: "Abraham-Hicks en palabras sencillas: quién es Esther Hicks, la ley de la atracción como la enseñan, el vórtice, la escala de guía emocional y cómo se practica.",
    h1: "Abraham-Hicks: las enseñanzas, explicadas en palabras sencillas",
    definition: "Abraham-Hicks es el nombre de las enseñanzas que presenta Esther Hicks, que según ella vienen de un grupo de maestros no físicos a los que llama Abraham. Con su difunto esposo, Jerry Hicks, escribió libros como Pide y se te dará. La idea central es la ley de la atracción: sentirte bien te alinea con lo que quieres.",
    quick: "La práctica de cada día es sencilla: fíjate en cómo te sientes, busca un sentimiento un poco mejor, aprecia lo que ya está bien y suelta la lucha, muchas veces con una meditación corta y tranquila cada día.",
    bestFor: "quien escucha a Abraham-Hicks y quiere una rutina diaria tranquila alrededor de eso.",
    sections: [
      ["Las ideas principales", `<ul>
<li><strong>La ley de la atracción:</strong> lo semejante atrae a lo semejante, así que importa cómo te sientes.</li>
<li><strong>Tus emociones son una guía:</strong> sentirte mejor significa que vas hacia lo que quieres.</li>
<li><strong>El vórtice:</strong> su imagen de todo lo que has pedido, esperando a que te sientas lo bastante bien para dejarlo entrar.</li>
<li><strong>Permitir:</strong> menos empujar, más alivio.</li>
</ul>`],
      ["Las prácticas que usa la gente", `<ul>
<li><strong>Meditación diaria</strong> de unos 15 minutos para aquietar el pensamiento.</li>
<li><strong>La escala de guía emocional:</strong> buscar el siguiente sentimiento mejor.</li>
<li><strong>La racha de apreciación:</strong> nombrar lo que aprecias hasta que crece el buen sentimiento.</li>
<li><strong>La rueda del enfoque:</strong> rodear un deseo con frases que ya crees.</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Una rutina diaria y tranquila al estilo Abraham-Hicks con Peace Be Still", "Peace Be Still te da las piezas de cada día: una frase para decir en voz alta y empezar la mañana sintiéndote bien, sesiones nocturnas susurradas para meditar en calma e imaginar lo que quieres, un chat tranquilo para cuando te sientes mal y un diario para tus listas de apreciación. Puedes escuchar mientras descansas o sigues con tu día."],
    faq: [
      ["¿Quién es Abraham en Abraham-Hicks?", "Esther Hicks dice que Abraham es un grupo de maestros no físicos cuyas ideas ella transmite; los libros y charlas se publican como Abraham-Hicks."],
      ["¿Qué es el vórtice en Abraham-Hicks?", "Su nombre para todo lo que alguna vez has pedido, guardado y listo hasta que te sientas lo bastante bien para dejarlo entrar."],
      ["¿Hay una app para las prácticas de Abraham-Hicks?", "Peace Be Still no tiene vínculo con Abraham-Hicks, pero te da una frase diaria para la mañana, meditaciones nocturnas susurradas, un chat tranquilo y un diario para esos mismos hábitos, en el App Store y en Google Play."],
    ],
  },
  "abraham-hicks-meditation": {
    slug: "meditacion-abraham-hicks",
    indexLabel: "La meditación de Abraham-Hicks",
    indexNote: "La práctica diaria de 15 minutos, por la mañana y por la noche.",
    title: "Meditación de Abraham-Hicks: la práctica diaria de 15 minutos",
    description: "La meditación de Abraham-Hicks: unos 15 minutos al día de calma para frenar el pensamiento y sentirte mejor. Cómo hacerla de mañana o de noche, sin dejarla.",
    h1: "La meditación de Abraham-Hicks: cómo funciona la práctica diaria",
    definition: "La meditación que enseña Abraham-Hicks es sencilla: siéntate en silencio unos 15 minutos al día y deja que tus pensamientos se calmen, muchas veces siguiendo la respiración o un sonido suave. La meta no es pensar en lo que quieres, sino dejar de resistir, sentirte mejor y dejar que ese buen sentimiento crezca. Mucha gente también busca sus meditaciones guiadas para el bienestar general.",
    quick: "Pon un temporizador de 15 minutos, siéntate o acuéstate cómodo, sigue tu respiración o un sonido suave, deja pasar los pensamientos sin perseguirlos y termina con una frase de algo que aprecias.",
    bestFor: "quien quiere una meditación diaria corta que vaya con la ley de la atracción.",
    sections: [
      ["¿De mañana o de noche?", `<ul>
<li><strong>De mañana:</strong> antes de que el día agarre velocidad, para empezar sintiéndote bien.</li>
<li><strong>De noche:</strong> para soltar el día y dormirte en calma, imaginando lo que quieres.</li>
</ul>
<p>Las dos funcionan. Importa más la constancia que la hora.</p>`],
      ["Cómo no dejarla", `<ul>
<li>A la misma hora y en el mismo lugar cada día.</li>
<li>A mucha gente le ayuda más un sonido suave que el silencio.</li>
<li>Si te saltas un día, vuelve a empezar, sin reponer nada.</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Tu meditación diaria, de mañana y de noche, en Peace Be Still", "Peace Be Still te da una frase para empezar la mañana sintiéndote bien y sesiones nocturnas susurradas para calmar la mente e imaginar lo que quieres, con la pantalla oscura y un temporizador. Dale play y escucha mientras descansas."],
    faq: [
      ["¿Cuánto dura la meditación de Abraham-Hicks?", "Unos 15 minutos al día es lo que suelen sugerir."],
      ["¿En qué se piensa durante la meditación?", "Idealmente en nada en particular: dejas que los pensamientos se calmen, en vez de pensar en lo que quieres."],
      ["¿Hay una app para meditar con la ley de la atracción?", "Peace Be Still tiene sesiones nocturnas susurradas y una frase diaria para la mañana, en el App Store y en Google Play. No tiene vínculo con Abraham-Hicks."],
    ],
  },
  "emotional-guidance-scale": {
    slug: "escala-de-guia-emocional",
    indexLabel: "La escala de guía emocional",
    indexNote: "Cómo subir un sentimiento a la vez.",
    title: "Escala de guía emocional: cómo subir un escalón a la vez",
    description: "La escala de guía emocional de Abraham-Hicks va de la alegría y la apreciación al miedo y la impotencia. Cómo usarla: busca el siguiente sentimiento mejor.",
    h1: "La escala de guía emocional: cómo usarla, un escalón a la vez",
    definition: "La escala de guía emocional es una lista de 22 sentimientos del libro de Abraham-Hicks Pide y se te dará: arriba, la alegría, la apreciación y la libertad; en el medio, la esperanza, el aburrimiento y la frustración; abajo, el miedo, el duelo y la impotencia. La idea no es saltar a la alegría, sino buscar un sentimiento un escalón mejor que el que tienes.",
    quick: "Nombra cómo te sientes ahora mismo, busca un pensamiento que se sienta un poquito mejor (de la desesperación al enojo, de la preocupación a la esperanza), quédate ahí un momento y vuelve a subir.",
    bestFor: "quien se siente estancado y siente que pensar en positivo es un salto demasiado grande.",
    sections: [
      ["Cómo usar la escala", `<ol>
<li><strong>Nómbralo.</strong> ¿Dónde estás, de verdad? ¿Preocupación, frustración, agobio?</li>
<li><strong>Sube un escalón.</strong> Un pensamiento que se sienta un poco mejor, aunque no sea alegre.</li>
<li><strong>Quédate.</strong> Deja que ese sentimiento mejor se asiente.</li>
<li><strong>Vuelve a subir,</strong> más tarde o mañana.</li>
</ol>`],
      ["Por qué funcionan los pasos pequeños", `<p>Saltar de la preocupación a «todo es perfecto» casi siempre suena falso. Un paso pequeño se siente creíble, y muchos pasos pequeños suman.</p>
<p class="muted">La escala no es atención médica. Si el bajón no te deja vivir tus días, un médico o un consejero con licencia puede ayudarte. Si piensas en hacerte daño, llama o envía un mensaje al <a href="tel:988">988</a> (Estados Unidos; para español, marca 2), a cualquier hora.</p>
{{HONEST}}`],
    ],
    app: ["Sube por la escala con Peace Be Still", "Cuando te sientes mal, el chat de Mentalidad de Peace Be Still te da una respuesta corta y tranquila que te ayuda a encontrar el siguiente pensamiento mejor, y la frase de la mañana te da una frase creíble para decir en voz alta."],
    faq: [
      ["¿Cuántos niveles tiene la escala de guía emocional?", "22, de la alegría, la apreciación y la libertad arriba, al miedo, el duelo y la impotencia abajo."],
      ["¿De dónde viene la escala de guía emocional?", "Del libro de Abraham-Hicks Pide y se te dará, de Esther y Jerry Hicks."],
      ["¿Hay una app que me ayude a sentirme mejor paso a paso?", "Peace Be Still tiene un chat de Mentalidad tranquilo, marcado como IA, además de una frase diaria y sesiones nocturnas susurradas, en el App Store y en Google Play."],
    ],
  },
  "rampage-of-appreciation": {
    slug: "racha-de-apreciacion",
    indexLabel: "La racha de apreciación",
    indexNote: "La lista de la mañana que hace crecer el buen sentimiento.",
    title: "Racha de apreciación: cómo hacer tu racha de la mañana",
    description: "La racha de apreciación (rampage of appreciation) de Abraham-Hicks: nombra lo que aprecias, una cosa tras otra, hasta que crezca el buen sentimiento.",
    h1: "La racha de apreciación: cómo hacer una racha por la mañana",
    definition: "La racha de apreciación (en inglés, «rampage of appreciation») es una práctica de Abraham-Hicks: nombras algo que aprecias, luego otra cosa y otra más, rápido y en voz alta o en papel, hasta que el buen sentimiento crece solo. Mucha gente la hace apenas se levanta, por eso también se le dice la racha de la mañana («morning rampage»).",
    quick: "Empieza por lo pequeño (el café, la luz, la cama calientita), di cada cosa en voz alta o escríbela, sigue un minuto o dos y deja que una te lleve a la siguiente.",
    bestFor: "quien quiere empezar el día rápido y con buen ánimo.",
    sections: [
      ["Cómo hacer una racha", `<ol>
<li>Empieza con algo fácil y cercano: tu almohada, la luz de la mañana.</li>
<li>Di por qué lo aprecias, en una frase.</li>
<li>Pasa enseguida a lo siguiente.</li>
<li>Sigue hasta que se sienta como impulso, más o menos un minuto o dos.</li>
</ol>
<p>Ejemplo: «Me encanta este café. Me encanta que dormí bien. Me encanta que salió el sol. Me encanta que mi amiga me escribió ayer...»</p>`],
      ["Consejos", `<ul>
<li>En voz alta le funciona mejor a mucha gente que en la cabeza.</li>
<li>Si se siente forzado, ve a algo más pequeño y más concreto.</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Empieza tu racha de la mañana con Peace Be Still", "El Morning Word de Peace Be Still te da una frase para decir en voz alta y arrancar la racha, y el diario guarda tus listas de apreciación en tu teléfono."],
    faq: [
      ["¿Qué es el «morning rampage»?", "Una racha de apreciación hecha justo al despertar: nombrar una cosa buena tras otra hasta que el sentimiento crece."],
      ["¿Cuánto debe durar una racha de apreciación?", "Un minuto o dos le basta a la mayoría; algunos siguen más."],
      ["¿Hay una app para la racha de la mañana?", "Peace Be Still tiene una frase diaria para decir en voz alta por la mañana y un diario privado para tus listas, en el App Store y en Google Play."],
    ],
  },
  "focus-wheel": {
    slug: "rueda-del-enfoque",
    indexLabel: "La rueda del enfoque",
    indexNote: "Rodea un deseo con frases que ya crees.",
    title: "Rueda del enfoque: cómo funciona el proceso de Abraham-Hicks",
    description: "La rueda del enfoque es un proceso de Abraham-Hicks: escribe un deseo en el centro de un círculo y rodéalo con 12 frases que ya crees. Cómo hacer la tuya.",
    h1: "La rueda del enfoque: cómo hacer una",
    definition: "La rueda del enfoque (en inglés, «focus wheel») es un proceso del libro de Abraham-Hicks Pide y se te dará. Dibujas un círculo, escribes un deseo en el centro y luego, alrededor, 12 frases que ya crees y que se inclinan hacia ese deseo. Al dar la vuelta a la rueda pasas de la duda a un sentimiento más cerca de creerlo.",
    quick: "Escribe el deseo en el centro y luego 12 frases verdaderas y creíbles alrededor («ya he hecho cosas difíciles»), de las más fáciles a las más cercanas al deseo, y al final vuelve a leer el centro.",
    bestFor: "quien quiere manifestar algo pero todavía no se lo cree del todo.",
    sections: [
      ["Cómo hacer una rueda del enfoque", `<ol>
<li>Dibuja un círculo grande con uno pequeño en el medio.</li>
<li>En el medio, escribe el deseo como ya cierto: «Tengo un trabajo que me encanta».</li>
<li>Alrededor, escribe 12 frases que ya crees: «Sé en qué soy bueno», «Ya me han contratado antes».</li>
<li>Léelas en orden y luego vuelve a leer el centro. Fíjate si se siente más cerca.</li>
</ol>`],
      ["Si una frase se siente falsa", `<p>Táchala y escribe una más suave. La rueda solo funciona con frases que puedas decir con sinceridad.</p>
{{HONEST}}`],
    ],
    app: ["Guarda las frases de tu rueda con Peace Be Still", "Escribe tu rueda en el diario de Peace Be Still, di una frase en voz alta cada mañana con Morning Word e imagina el centro de la rueda de noche con una Imagination Night."],
    faq: [
      ["¿Cuántas frases lleva una rueda del enfoque?", "Doce, alrededor del deseo del centro."],
      ["¿De dónde viene la rueda del enfoque?", "Del libro de Abraham-Hicks Pide y se te dará."],
      ["¿Puedo hacer una rueda del enfoque en el teléfono?", "Sí: el diario de Peace Be Still guarda tus frases en tu teléfono, con una frase diaria y sesiones nocturnas, en el App Store y en Google Play."],
    ],
  },
  "369-method": {
    slug: "metodo-369",
    indexLabel: "El método 369",
    indexNote: "Escríbelo 3, 6 y 9 veces al día; de dónde viene.",
    title: "Método 369: cómo hacerlo y de dónde viene",
    description: "El método 369: escribe lo que quieres 3 veces en la mañana, 6 en la tarde y 9 en la noche. Cómo hacerlo, ejemplos y la verdad sobre su lazo con Nikola Tesla.",
    h1: "El método 369: cómo hacerlo, con ejemplos",
    definition: "El método 369 es una práctica para manifestar que se hizo popular en TikTok alrededor de 2020: escribes una frase sobre lo que quieres 3 veces en la mañana, 6 en la tarde y 9 en la noche, durante cierto número de días. Muchas veces se asocia con el inventor Nikola Tesla, pero no hay ningún registro confiable de que Tesla lo enseñara.",
    quick: "Escribe una frase corta en presente («Estoy tan feliz ahora que...»), 3 veces al despertar, 6 en la tarde y 9 antes de dormir, durante 33 o 45 días, y siéntela como cierta mientras escribes.",
    bestFor: "quien prefiere una rutina escrita y con estructura.",
    sections: [
      ["Cómo hacer el método 369", `<ol>
<li>Elige un deseo y escríbelo como una sola frase en presente.</li>
<li>En la mañana: escríbelo 3 veces.</li>
<li>En la tarde: escríbelo 6 veces.</li>
<li>En la noche: escríbelo 9 veces y quédate un rato con el sentimiento.</li>
<li>Repite durante 33 o 45 días, como dicen la mayoría de las versiones.</li>
</ol>`],
      ["Ejemplos", `<ul>
<li>«Estoy muy agradecida de empezar mi nuevo trabajo en marzo».</li>
<li>«Hablo con calma y con seguridad».</li>
<li>«Me encanta llegar a mi propio apartamento».</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Haz el método 369 con Peace Be Still", "Escribe tus frases de 3, 6 y 9 en el diario privado de Peace Be Still, di tu frase en voz alta con Morning Word y termina la noche dentro de la escena con una Imagination Night, escuchando mientras te duermes."],
    faq: [
      ["¿Nikola Tesla creó el método 369?", "No hay ningún registro confiable. En internet se cita a Tesla hablando del 3, el 6 y el 9, pero el método en sí se hizo popular en redes sociales alrededor de 2020."],
      ["¿Cuántos días se hace el método 369?", "La mayoría de las versiones dicen 33 o 45 días."],
      ["¿Hay una app para el método 369?", "Peace Be Still tiene un diario privado para tus frases, una frase diaria para decir en voz alta y sesiones nocturnas, en el App Store y en Google Play."],
    ],
  },
  "whisper-method": {
    slug: "metodo-del-susurro",
    indexLabel: "El método del susurro",
    indexNote: "Imaginar un mensaje tranquilo para alguien, y dónde está el límite.",
    title: "Método del susurro: cómo funciona y cómo hacerlo con cariño",
    description: "El método del susurro: relájate, imagina a alguien y susúrrale un mensaje amable. Cómo lo hace la gente, y la verdad: sus decisiones siguen siendo suyas.",
    h1: "El método del susurro: cómo funciona",
    definition: "El método del susurro (en inglés, «whisper method») es una tendencia para manifestar que viene de TikTok: te relajas, imaginas a una persona (o una meta) y te imaginas susurrándole un mensaje corto al oído, casi siempre tres veces, y luego lo sueltas. La mayoría lo usa para una persona específica. Es una práctica para tus propios sentimientos: no puede hacer que nadie piense ni haga nada.",
    quick: "Relájate, imagina a la persona en un momento tranquilo y feliz, imagina que le susurras una frase amable («te sientes bien conmigo»), repítela tres veces y luego suéltala y sigue con tu día.",
    bestFor: "quien quiere imaginar que una relación va bien, con suavidad.",
    sections: [
      ["Cómo hacerlo", `<ol>
<li>Siéntate o acuéstate en un lugar tranquilo y relájate.</li>
<li>Imagina a la persona, o imagínate a ti en la vida que quieres.</li>
<li>Imagina que te acercas y le susurras una frase corta y amable.</li>
<li>Dila tres veces y luego suéltala.</li>
</ol>`],
      ["La verdad honesta", `<p>Las decisiones de otras personas son suyas. El uso sano del método del susurro es sentirte tú más en calma y más abierto, no controlar a nadie. Si alguien te dijo que no o te pidió espacio, respétalo.</p>
{{HONEST}}`],
    ],
    app: ["Imagínalo con calma con Peace Be Still", "Las Imagination Nights de Peace Be Still incluyen escenas como Someone Glad to See You y The Talk That Went Well, leídas en voz baja para que escuches, imagines y sueltes, además de un chat tranquilo para cuando le das demasiadas vueltas."],
    faq: [
      ["¿Qué es el método del susurro?", "Una tendencia para manifestar: imaginas a alguien y te imaginas susurrándole un mensaje corto al oído tres veces, y luego lo sueltas."],
      ["¿El método del susurro hace que alguien piense en ti?", "Nadie puede prometer eso. Es una práctica para tus propios sentimientos; las decisiones de otras personas siguen siendo suyas."],
      ["¿Hay una app para el método del susurro?", "Peace Be Still tiene escenas nocturnas susurradas para imaginar que tus relaciones van bien, en el App Store y en Google Play."],
    ],
  },
  "manifest-a-specific-person": {
    slug: "manifestar-a-una-persona-especifica",
    indexLabel: "Cómo manifestar a una persona específica",
    indexNote: "Imaginar una relación, con honestidad: sus decisiones son suyas.",
    title: "Cómo manifestar a una persona específica: una guía honesta",
    description: "Cómo manifiesta la gente a una persona específica: SATS, el guion, el método del susurro y vivir en el final, y la verdad de que sus decisiones son suyas.",
    h1: "Cómo manifestar a una persona específica, con honestidad",
    definition: "Manifestar a una persona específica (en inglés, «specific person» o SP) es usar prácticas para manifestar, como SATS, escribir un guion o el método del susurro, para imaginar que una relación con una persona va bien. Estas prácticas trabajan sobre tus propios sentimientos y decisiones. Ningún método puede hacer que otra persona sienta o haga algo; sus decisiones son suyas.",
    quick: "Imagina una escena tranquila con esa persona (un saludo cálido, una buena plática), siéntela como real antes de dormir, escríbela en tu diario y luego vive bien tu propia vida: sé alguien con quien tú querrías estar, y respeta lo que la otra persona decida.",
    bestFor: "quien piensa mucho en una persona y quiere una forma más tranquila de sostener esa esperanza.",
    sections: [
      ["Los métodos que usa la gente", `<ul>
<li><strong>SATS:</strong> una escena corta con esa persona, repetida mientras te duermes.</li>
<li><strong>El guion:</strong> escribir la relación como si ya estuviera pasando.</li>
<li><strong>El método del susurro:</strong> imaginar que le dices un mensaje amable.</li>
<li><strong>Vivir en el final:</strong> pensar desde la esperanza cumplida, y luego soltarla.</li>
</ul>`],
      ["La forma saludable de hacerlo", `<ul>
<li>Respeta un no, un bloqueo o una petición de espacio. Nunca busques a alguien que te pidió que no lo hicieras.</li>
<li>Sigue viviendo tu propia vida: amistades, trabajo, descanso.</li>
<li>Si pensar en una persona se está adueñando de tus días, habla con alguien de confianza o con un consejero.</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Imagínalo con calma con Peace Be Still", "Peace Be Still tiene noches susurradas como Someone Glad to See You, The Talk That Went Well y A Friend Who Gets You, para que escuches e imagines mientras te duermes, además de Escribe tu propia noche para tu propia escena y un chat tranquilo para cuando le das demasiadas vueltas."],
    faq: [
      ["¿Se puede manifestar a una persona específica?", "Puedes imaginar que una relación va bien y cambiar cómo te sientes y cómo actúas. Ningún método puede hacer que otra persona te elija."],
      ["¿Cuál es el mejor método para manifestar a una persona específica?", "La mayoría empieza con SATS: una escena corta y cálida con esa persona, repetida mientras se duermen."],
      ["¿Hay una app que ayude?", "Peace Be Still tiene escenas susurradas sobre relaciones para la hora de dormir, un diario privado y un chat tranquilo, en el App Store y en Google Play."],
    ],
  },
  "sock-method": {
    slug: "metodo-del-calcetin",
    indexLabel: "El método del calcetín",
    indexNote: "La tendencia de las redes, y la parte que sirve para cualquier método.",
    title: "Método del calcetín para manifestar: qué es y cómo hacerlo",
    description: "El método del calcetín es una tendencia de las redes para manifestar. Hay varias versiones; casi todas escriben un deseo y lo sienten como hecho. Así se hace.",
    h1: "El método del calcetín: qué es y cómo hacerlo",
    definition: "El método del calcetín (en inglés, «sock method») es una tendencia para manifestar que circula en redes sociales. Las versiones cambian, pero casi todas se resumen en escribir un deseo en un papelito, tenerlo cerca de ti (en un calcetín) para no olvidarlo y sentirlo como ya hecho hasta que lo sueltas.",
    quick: "Escribe un deseo como si ya fuera cierto, guárdalo en algún lugar cerca de ti, léelo una vez en la mañana y otra en la noche, imagínalo como hecho y sigue con tu día.",
    bestFor: "quien prefiere un ritual pequeño y físico para acordarse de su deseo.",
    sections: [
      ["Cómo hacerlo", `<ol>
<li>Escribe un deseo en presente.</li>
<li>Dóblalo y tenlo cerca: un calcetín, un bolsillo, el cajón junto a la cama.</li>
<li>Léelo una vez en la mañana y otra en la noche.</li>
<li>Imagínalo como hecho durante un minuto y luego suéltalo.</li>
</ol>`],
      ["Lo que comparten todos los métodos", `<p>El calcetín, el loto y el 369 comparten el mismo centro: un deseo claro, dicho o escrito como cierto, sentido un momento cada día. El ritual está ahí para ayudarte a recordar.</p>
{{HONEST}}`],
    ],
    app: ["Haz el método del calcetín con Peace Be Still", "Guarda tu deseo en el diario de Peace Be Still, dilo en voz alta cada mañana con Morning Word y, de noche, escucha una Imagination Night mientras descansas con él."],
    faq: [
      ["¿Qué es el método del calcetín para manifestar?", "Un ritual de redes sociales para manifestar: escribes un deseo, lo tienes cerca (en un calcetín) y lo sientes como hecho cada día. Hay varias versiones."],
      ["¿Cuánto tiempo se hace el método del calcetín?", "La mayoría de las versiones dicen que hasta que el deseo se sienta en paz, y luego lo sueltas."],
      ["¿Una app puede ayudar con el método del calcetín?", "Peace Be Still guarda tu deseo en un diario privado, con una frase diaria y sesiones nocturnas, en el App Store y en Google Play."],
    ],
  },
  "lotus-method": {
    slug: "metodo-del-loto",
    indexLabel: "El método del loto",
    indexNote: "La tendencia tranquila de manifestar con las manos abiertas.",
    title: "Método del loto para manifestar: qué es y cómo hacerlo",
    description: "El método del loto es una tendencia de las redes para manifestar con calma y soltando. Hay varias versiones; aquí va una sencilla para hacer en minutos.",
    h1: "El método del loto: qué es y cómo hacerlo",
    definition: "El método del loto (en inglés, «lotus method») es una tendencia para manifestar que circula en redes sociales. Las versiones cambian, pero casi todas se basan en la imagen de una flor de loto que se abre: te sientas con calma, imaginas tu deseo abriéndose como una flor, lo sientes como ya hecho y luego lo sueltas en vez de apretarlo.",
    quick: "Siéntate cómodo, respira despacio, imagina tu deseo abriéndose como un loto, siéntelo como hecho, quédate ahí unos minutos y luego suéltalo.",
    bestFor: "quien prefiere manifestar con calma y soltando, en vez de con listas escritas.",
    sections: [
      ["Cómo hacerlo", `<ol>
<li>Siéntate o acuéstate y respira despacio.</li>
<li>Imagina una flor cerrada, y luego imagina que se abre mientras tu deseo se cumple.</li>
<li>Siente el momento en que ya está hecho.</li>
<li>Quédate ahí y luego suéltalo.</li>
</ol>`],
      ["Por qué importa la calma", `<p>La mayoría de quienes enseñan a manifestar dicen que apretar y preocuparse estorban. La imagen del loto recuerda sostener el deseo con las manos abiertas.</p>
{{HONEST}}`],
    ],
    app: ["Haz el método del loto con Peace Be Still", "Las Imagination Nights de Peace Be Still son sesiones tranquilas y susurradas para imaginar tu deseo como hecho y soltarlo, con la pantalla oscura y un temporizador. Dale play y escucha."],
    faq: [
      ["¿Qué es el método del loto para manifestar?", "Un ritual de redes sociales basado en la calma: imaginas tu deseo abriéndose como un loto, lo sientes como hecho y lo sueltas. Hay varias versiones."],
      ["¿Cuánto tarda el método del loto?", "Unos minutos bastan en casi todas las versiones."],
      ["¿Hay una app para el método del loto?", "Peace Be Still tiene sesiones tranquilas y susurradas para imaginar y soltar, en el App Store y en Google Play."],
    ],
  },
  "o-method-manifestation": {
    slug: "metodo-o-manifestacion",
    indexLabel: "El método O (para adultos)",
    indexNote: "Qué es, en palabras sencillas, y una forma más tranquila de lograr lo mismo.",
    title: "Método O para manifestar: qué es (para adultos)",
    description: "El método O es una tendencia para adultos que une un deseo con un momento de liberación profunda. Qué es, en palabras sencillas, y una forma más tranquila.",
    h1: "El método O: qué es, en palabras sencillas",
    definition: "El método O es una tendencia para manifestar, para adultos, que circula en redes sociales. Une el sostener un deseo en la mente con el momento de mayor liberación física, con la idea de que ahí la mente está más abierta. La misma idea, un deseo sostenido en un estado profundamente relajado y abierto, está en el corazón de métodos más tranquilos como SATS.",
    quick: "Si quieres ese mismo estado abierto sin el ritual, prueba SATS: relájate profundamente mientras te duermes y sostén una escena corta de tu deseo cumplido.",
    bestFor: "adultos que oyeron hablar del método O y quieren entenderlo, o buscan una alternativa más tranquila.",
    sections: [
      ["Qué es el método O", `<p>Esta página es para adultos. La idea es sostener un deseo claro, como ya hecho, en un momento de liberación y relajación profunda, y luego soltarlo. Quienes lo enseñan dicen que lo importante es el estado abierto y relajado, no el acto en sí.</p>`],
      ["El camino más tranquilo al mismo estado", `<p>El estado parecido al sueño (SATS) te da la misma relajación profunda cada noche: acuéstate, deja que el cuerpo se ponga pesado y repite una escena corta de tu deseo cumplido mientras te vas quedando dormido.</p>
{{HONEST}}`],
    ],
    app: ["Llega a ese estado abierto con Peace Be Still", "Las Imagination Nights de Peace Be Still te llevan a una relajación profunda y leen en voz baja una escena de tu deseo cumplido, para que escuches y la dejes entrar, con la pantalla oscura y un temporizador."],
    faq: [
      ["¿Qué es el método O para manifestar?", "Una tendencia de redes para adultos: sostener un deseo en la mente en un momento de liberación profunda, con la idea de que ahí la mente está más abierta."],
      ["¿Hay una alternativa más tranquila al método O?", "SATS, el estado parecido al sueño: sostén una escena corta de tu deseo mientras te duermes."],
      ["¿Hay una app para manifestar con relajación profunda?", "Peace Be Still tiene Imagination Nights susurradas para relajarte profundamente e imaginar, en el App Store y en Google Play."],
    ],
  },
  "neville-goddard": {
    slug: "neville-goddard",
    indexLabel: "¿Quién fue Neville Goddard?",
    indexNote: "Su vida, sus libros y su enseñanza, en palabras sencillas.",
    title: "Neville Goddard: quién fue y qué enseñó",
    description: "¿Quién fue Neville Goddard? El conferencista de Barbados (1905-1972) detrás de la ley de la asunción: su vida, sus libros, sus métodos y cómo leía la Biblia.",
    h1: "Neville Goddard: quién fue y qué enseñó",
    definition: "Neville Goddard (1905-1972) fue un conferencista y autor nacido en Barbados que enseñó en Nueva York y Los Ángeles. Enseñaba que la imaginación crea la experiencia: asume el sentimiento del deseo cumplido y persiste en él. Leía la Biblia como un libro sobre la imaginación humana, y hoy sus ideas se conocen como la ley de la asunción.",
    quick: "Su enseñanza en una frase: imagina desde el deseo cumplido, siéntelo como real, sobre todo en el estado de sueño antes de dormir, y persiste hasta que aparezca en tu vida.",
    bestFor: "quien sigue oyendo «Neville» y quiere al hombre y sus ideas en un solo lugar.",
    sections: [
      ["Su vida, en breve", `<p>Neville nació en Barbados en 1905, uno de diez hermanos, y se mudó a Nueva York a los 17 años. Estudió con un maestro al que llamaba Abdullah, y dio conferencias durante décadas, sobre todo en Nueva York y Los Ángeles, hasta su muerte en 1972. Casi todos le dicen simplemente Neville.</p>`],
      ["Cómo leía Neville la Biblia", `<p>Neville daba sus conferencias desde la Biblia y leía sus historias como lecciones sobre la imaginación y la asunción. Muchas veces señalaba versículos como estos:</p>
{{V:MAR 11:24}}
{{V:ROM 4:17}}
<p>Los cristianos leen estos versículos de otra manera, como confianza en Dios. Las dos lecturas se explican en nuestras páginas en inglés sobre manifestar y la Biblia.</p>`],
      ["Sus métodos", `<ul>
<li><strong>Vivir en el final</strong>, <strong>SATS</strong> (el estado parecido al sueño), <strong>la revisión</strong>, <strong>la escalera</strong>, <strong>el amigo que te felicita</strong> y <strong>«ya está hecho»</strong>.</li>
</ul>
{{HONEST}}`],
    ],
    app: ["Practica los métodos de Neville con Peace Be Still", "Peace Be Still tiene una Imagination Night para cada uno de sus métodos, de Living in the End a It Is Done."],
    faq: [
      ["¿Quién fue Neville Goddard?", "Un conferencista y autor nacido en Barbados (1905-1972) que enseñó que la imaginación crea la experiencia; su enseñanza se conoce como la ley de la asunción."],
      ["¿Cuál es el libro más famoso de Neville Goddard?", "Feeling Is the Secret (El sentir es el secreto, 1944) es el más leído, junto con The Power of Awareness y At Your Command."],
      ["¿Hay una app con los métodos de Neville Goddard?", "Peace Be Still tiene noches susurradas para SATS, vivir en el final y la revisión, y puede sumar un versículo de la Reina-Valera 1909 si lo quieres. No tiene vínculo con los herederos de Neville Goddard."],
    ],
  },
  "neville-goddard-books": {
    slug: "libros-de-neville-goddard",
    indexLabel: "Los libros de Neville Goddard",
    indexNote: "Cuál leer primero y qué enseña cada uno.",
    title: "Libros de Neville Goddard: cuál leer primero",
    description: "Los libros de Neville Goddard en orden: At Your Command, Feeling Is the Secret, The Power of Awareness, The Law and the Promise y más. Cuál leer primero.",
    h1: "Los libros de Neville Goddard: cuál leer primero",
    definition: "Neville Goddard escribió unos diez libros cortos entre 1939 y 1966. Los más conocidos son At Your Command (1939), Your Faith Is Your Fortune (1941), Feeling Is the Secret (1944), The Power of Awareness (1952) y The Law and the Promise (1961). Casi todos se leen en una tarde, y varios circulan también en español.",
    quick: "Empieza con Feeling Is the Secret (corto y práctico), luego The Power of Awareness y después The Law and the Promise, con historias reales de sus alumnos.",
    bestFor: "quien quiere leer a Neville en un orden que tenga sentido.",
    sections: [
      ["Los libros principales, en orden", `<ul>
<li><strong>At Your Command</strong> (1939): el primero, corto y directo.</li>
<li><strong>Your Faith Is Your Fortune</strong> (1941): su lectura de la Biblia como imaginación.</li>
<li><strong>Feeling Is the Secret</strong> (1944): el estado de sueño y el sentimiento; el más leído.</li>
<li><strong>Prayer: The Art of Believing</strong> (1945).</li>
<li><strong>The Power of Awareness</strong> (1952): la asunción y la persistencia.</li>
<li><strong>The Law and the Promise</strong> (1961): historias de personas que usaron sus métodos.</li>
</ul>`],
      ["Dónde entra la Biblia", `<p>Neville construyó sus libros sobre las Escrituras. Un versículo al que volvía:</p>
{{V:HEB 11:1}}
{{HONEST}}`],
    ],
    app: ["Lleva sus libros a la práctica con Peace Be Still", "Leer es el comienzo; la práctica es de cada noche. Peace Be Still convierte sus métodos en Imagination Nights susurradas, con una frase para la mañana y un diario privado."],
    faq: [
      ["¿Qué libro de Neville Goddard leo primero?", "Feeling Is the Secret: es corto y práctico."],
      ["¿Cuántos libros escribió Neville Goddard?", "Unos diez libros cortos, de At Your Command (1939) a Resurrection (1966), además de muchas conferencias publicadas."],
      ["¿Hay una app para practicar los libros de Neville?", "Peace Be Still tiene noches susurradas para sus métodos y un versículo opcional de la Reina-Valera 1909, en el App Store y en Google Play."],
    ],
  },
  "bible-affirmations": {
    slug: "afirmaciones-biblicas",
    indexLabel: "Afirmaciones bíblicas",
    indexNote: "Afirmaciones sacadas directo de versículos de la Reina-Valera 1909.",
    title: "Afirmaciones bíblicas: 12 para decir en voz alta, con versículo",
    description: "Afirmaciones bíblicas: 12 frases cortas para decir en voz alta, cada una con su versículo de la Reina-Valera 1909 palabra por palabra, y cómo hacer las tuyas.",
    h1: "Afirmaciones bíblicas: 12 para decir en voz alta, cada una con su versículo",
    definition: "Una afirmación bíblica es una frase corta, en primera persona, que dice lo que un versículo ya dice, con el versículo al lado. No es un deseo que tú inventas; está de acuerdo con la Palabra de Dios. Por ejemplo, de Filipenses 4:13 sale: «Todo lo puedo en Cristo».",
    quick: "Toma un versículo, conserva su sentido, ponlo en primera persona, dilo en voz alta en la mañana y quédate con la cita a la mano.",
    bestFor: "cualquiera que quiera afirmaciones con raíz en las Escrituras, no solo en hablarse bonito.",
    sections: [
      ["12 afirmaciones bíblicas", `<ol>
<li>Todo lo puedo en Cristo. {{V:PHI 4:13}}</li>
<li>No temeré, porque Dios está conmigo. {{V:ISA 41:10}}</li>
<li>Fui hecho de una manera admirable. {{V:PSA 139:14}}</li>
<li>Dios me dio espíritu de poder, de amor y de templanza. {{V:2TI 1:7}}</li>
<li>Soy más que vencedor. {{V:ROM 8:37}}</li>
<li>Soy una nueva criatura. {{V:2CO 5:17}}</li>
</ol>`],
      ["Seis más para los días difíciles", `<ol start="7">
<li>Sus misericordias son nuevas esta mañana. {{V:LAM 3:22-23}}</li>
<li>Echo sobre él toda mi ansiedad. {{V:1PE 5:7}}</li>
<li>Mientras espero, mis fuerzas se renuevan. {{V:ISA 40:31}}</li>
<li>Todas las cosas obran juntas para bien. {{V:ROM 8:28}}</li>
<li>Dios suplirá lo que me falta. {{V:PHI 4:19}}</li>
<li>Este es el día que hizo el Señor. {{V:PSA 118:24}}</li>
</ol>`],
    ],
    app: "Peace Be Still te da una declaración cada mañana, unida palabra por palabra a un versículo de la Reina-Valera 1909.",
    faq: [
      ["¿Las afirmaciones son bíblicas?", "Decir en voz alta lo que dicen las Escrituras es bíblico: los Salmos están llenos de eso. Una afirmación bíblica se queda con lo que dice el versículo."],
      ["¿Qué afirmación bíblica es buena para la mañana?", `Salmos 118:24: {{Q:PSA 118:24}}`],
      ["¿Hay una app con afirmaciones bíblicas?", "El Morning Word de Peace Be Still te da una declaración diaria unida a un versículo de la Reina-Valera 1909, gratis todos los días, en el App Store y en Google Play."],
    ],
  },
  "christian-affirmations": {
    slug: "afirmaciones-cristianas",
    indexLabel: "Afirmaciones cristianas",
    indexNote: "Afirmaciones diarias para cristianos, cada una con su versículo.",
    title: "Afirmaciones cristianas para cada día, con su versículo",
    description: "Afirmaciones cristianas para cada día: identidad, miedo, trabajo y descanso, cada una con un versículo de la Reina-Valera 1909, y qué las distingue.",
    h1: "Afirmaciones cristianas para cada día",
    definition: "Las afirmaciones cristianas son frases cortas que dices sobre ti y sobre tu día y que están de acuerdo con lo que dice la Biblia, no con lo que esperas que sea verdad. La diferencia con el pensamiento positivo de siempre es la fuente: cada una descansa en un versículo.",
    quick: "Escoge una para el día (identidad, miedo, trabajo o descanso), dila en voz alta con su versículo y vuelve a ella cuando el día se ponga difícil.",
    bestFor: "cristianos que quieren el hábito diario de declarar la verdad sobre su vida.",
    sections: [
      ["Quién soy", `<p>«Soy hechura de Dios».</p>{{V:EPH 2:10}}
<p>«Mayor es el que está en mí».</p>{{V:1JO 4:4}}`],
      ["Cuando tengo miedo", `<p>«Me esfuerzo y soy valiente».</p>{{V:JOS 1:9}}
<p>«Él no me dejará».</p>{{V:DEU 31:6}}`],
      ["Para el trabajo y el descanso", `<p>«Busco primero su reino».</p>{{V:MAT 6:33}}
<p>«Puedo estar quieto».</p>{{V:PSA 46:10}}`],
    ],
    app: "Peace Be Still te da una declaración nueva cada mañana, con su versículo de la Reina-Valera 1909.",
    faq: [
      ["¿En qué se distinguen las afirmaciones cristianas de las afirmaciones positivas?", "Las afirmaciones cristianas descansan en un versículo de la Biblia; las afirmaciones positivas, en lo que esperas o decides creer."],
      ["¿Los cristianos pueden usar afirmaciones?", "Muchos lo hacen, siempre que cada una esté de acuerdo con las Escrituras y no invente promesas."],
      ["¿Hay una app de afirmaciones cristianas?", "El Morning Word de Peace Be Still te da una declaración diaria unida a un versículo de la Reina-Valera 1909, en el App Store y en Google Play."],
    ],
  },
  "faith-declarations": {
    slug: "declaraciones-de-fe",
    indexLabel: "Declaraciones de fe",
    indexNote: "Declaraciones para decir con fe, cada una con su versículo.",
    title: "Declaraciones de fe para declarar sobre tu día, con su versículo",
    description: "Declaraciones de fe para decir en voz alta sobre tu día, tu familia y tu trabajo, cada una con su versículo de la Reina-Valera 1909, sin inventar promesas.",
    h1: "Declaraciones de fe para declarar sobre tu día",
    definition: "Una declaración de fe es una frase que dices en voz alta y que está de acuerdo con una promesa o una verdad de las Escrituras, dicha con fe en que Dios cumple su Palabra. El límite es que declaras lo que dice la Biblia, no lo que tú quieres que diga.",
    quick: "Escoge un versículo, conviértelo en una declaración en primera persona, dila en voz alta en la mañana y sobre tu familia, y ten la cita al lado.",
    bestFor: "quien quiere empezar el día diciendo las Escrituras en voz alta.",
    sections: [
      ["Sobre tu día", `<p>«El Señor es mi pastor; nada me faltará».</p>{{V:PSA 23:1}}
<p>«Él es poderoso para hacer mucho más de lo que pido».</p>{{V:EPH 3:20}}`],
      ["Sobre tu casa y tu familia", `<p>«Sus ángeles me guardan en todos mis caminos».</p>{{V:PSA 91:11}}
<p>«Ninguna arma forjada contra mí prosperará».</p>{{V:ISA 54:17}}`],
      ["Hablar con cuidado", `<p>Las Escrituras toman en serio las palabras:</p>{{V:PRO 18:21}}
<p>Declara lo que dice el versículo, y deja el cómo y el cuándo en manos de Dios.</p>`],
    ],
    app: "Peace Be Still te da una declaración cada mañana, unida palabra por palabra a un versículo de la Reina-Valera 1909.",
    faq: [
      ["¿Qué es una declaración de fe?", "Una frase dicha en voz alta que está de acuerdo con una promesa o una verdad de las Escrituras."],
      ["¿Qué declaración poderosa puedo decir en la mañana?", `Salmos 23:1: {{Q:PSA 23:1}}`],
      ["¿Hay una app con declaraciones diarias?", "El Morning Word de Peace Be Still te da una declaración diaria con su versículo de la Reina-Valera 1909, gratis, en el App Store y en Google Play."],
    ],
  },
};
