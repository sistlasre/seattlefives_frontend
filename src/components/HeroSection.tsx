import React, { useState, useEffect } from 'react';

const HeroSection = () => {
  const images = [
    {
      src: "https://seattle-fives-images.s3.us-east-1.amazonaws.com/seattle_fives_vegas_2026.jpg",
      alt: "Seattle Fives Vegas 2026"
    },
    {
      src: "https://seattle-fives-images.s3.us-east-1.amazonaws.com/seattle_fives_vegas_2025.jpg", // Replace with your 2nd image URL
      alt: "Seattle Fives Vegas 2025"
    },
    {
      src: "https://seattle-fives-images.s3.us-east-1.amazonaws.com/seattle_fives_vancouver_2024.jpg", // Replace with your 3rd image URL
      alt: "Seattle Fives Vancouver 2024"
    }
  ];

  const [currentIndex, setCurrentIndex] = useState(0);

  // Auto-slide every 4 seconds (optional)
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [images.length]);

  return (
    <section className="hero relative overflow-hidden border-b border-border">
      <div className="field-lines absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="relative max-w-7xl mx-auto px-6 py-20 md:py-32 grid md:grid-cols-[1.3fr_1fr] gap-14 items-center">
        <div>
          <p className="eyebrow mb-5">SEATTLE, WASHINGTON</p>
          <h1 className="text-6xl md:text-8xl font-bold tracking-tighter leading-[.95]">Find a<br /><span className="text-primary">5v5 league.</span></h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-lg mt-7 leading-relaxed">
            While the 5v5 format is becoming increasingly popular throughout the nation, there is still a lack of adoption/knowledge about it in Seattle.
            This website is meant to give people an opportunity to find more leagues or tournaments that run this format.
          </p>
        </div>

        {/* Right Column: Slider Container */}
        <div className="relative w-full">
          <div 
            className="relative aspect-[4/3] flex items-center justify-center overflow-hidden transition-transform duration-500"
            style={{ 
              // Alternates between -3deg (even index) and 3deg (odd index)
              transform: `rotate(${currentIndex % 2 === 0 ? -3 : 3}deg)` 
            }}
            aria-hidden="true"
          >
            {images.map((image, index) => (
              <img
                key={index}
                src={image.src}
                alt={image.alt}
                className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-700 ${
                  index === currentIndex ? 'opacity-100 z-10' : 'opacity-0 z-0'
                }`}
              />
            ))}
          </div>

          {/* Optional: Navigation Dots below the card */}
          <div className="flex justify-center gap-2 mt-4">
            {images.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  index === currentIndex ? 'bg-primary' : 'bg-primary/30'
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;